import { ApiError } from '@/core/http/apiError';
import { isProblem, ProblemType } from '@/core/http/problems';
import { normalizeOutline, sameContent } from './sameContent';
import type { NotebookRevision, Outline } from './types';
import { outlineProblem, type OutlineProblem } from './validation';

/** Waits this long after the last keystroke before saving (HU-11). */
export const TEXT_DELAY_MS = 1_000;
/** While typing without pause, saves at least this often. */
export const MAX_TEXT_WAIT_MS = 10_000;
/** Waits before each new attempt after a network or server failure; the last one repeats. */
export const RETRY_DELAYS_MS = [2_000, 5_000, 10_000, 30_000] as const;

/**
 * - saved: the server has everything. pending and saving: changes waiting or on their way ("Guardando…").
 * - offline: no connection; retrying: the server failed. Both retry by themselves and keep a draft.
 * - invalid: the outline breaks a rule and is not sent. rejected: the server refused it (422 or 400).
 * - conflict: the notebook was saved elsewhere with other contents. gone: the notebook no longer exists.
 */
export type SaveState =
  | 'saved'
  | 'pending'
  | 'saving'
  | 'offline'
  | 'retrying'
  | 'invalid'
  | 'rejected'
  | 'conflict'
  | 'gone';

export interface SaveDetail {
  /** True when screen readers should hear it: connection changes, errors and "Guardado" after reconnecting. */
  readonly announce?: boolean;
  /** Why the outline is invalid. */
  readonly problem?: OutlineProblem;
  /** Business rule the server reported when it rejected the outline. */
  readonly code?: string;
  /** False when this device could not keep the unsaved changes (they live only in this tab). */
  readonly draftStored?: boolean;
}

/** An outline the server stored, with its version. */
export interface Confirmed {
  readonly version: number;
  readonly topics: Outline;
}

export interface Draft {
  readonly baseVersion: number;
  readonly topics: Outline;
}

/** The draft of this notebook on this device. */
export interface NotebookDrafts {
  /** False when it could not be stored. */
  save(draft: Draft): boolean;
  remove(): void;
}

export interface AutosaveDeps {
  save(revision: NotebookRevision): Promise<{ readonly version: number }>;
  fetchLatest(): Promise<Confirmed>;
  readonly drafts: NotebookDrafts;
  isOnline(): boolean;
  onState(state: SaveState, detail: SaveDetail): void;
}

export type ChangeKind = 'text' | 'structure';

/**
 * What happens to a draft found when opening the notebook: discarded when the server already has it, applied
 * (sent) when it starts from the server's version, a conflict when the server moved on with other contents.
 */
export type DraftOutcome = 'applied' | 'conflict' | 'discarded';

export function draftOutcome(server: Confirmed, draft: Draft): DraftOutcome {
  if (sameContent(draft.topics, server.topics)) {
    return 'discarded';
  }
  return draft.baseVersion === server.version ? 'applied' : 'conflict';
}

const ANNOUNCED: ReadonlySet<SaveState> = new Set([
  'offline',
  'retrying',
  'invalid',
  'rejected',
  'conflict',
  'gone',
]);

/**
 * Saves the outline of one notebook as snapshots with optimistic concurrency (ADR-0015): one PUT in flight, the
 * changes that arrive meanwhile go in the next one, failures are retried and the unsaved snapshot is kept as a
 * draft on this device until the server confirms it.
 */
export class AutosaveQueue {
  private readonly deps: AutosaveDeps;
  private confirmed: Confirmed;
  private local: Outline;
  private state: SaveState = 'saved';
  private disconnected = false;
  private inFlight = false;
  private sendAgain = false;
  private firstUnsentAt: number | null = null;
  private textTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private retries = 0;
  private draftStored = true;
  /** The server's outline while the conflict dialog is open, and the version the local changes started from. */
  private theirs: Confirmed | null = null;
  private conflictBase = 0;
  private disposed = false;

  constructor(deps: AutosaveDeps, confirmed: Confirmed) {
    this.deps = deps;
    this.confirmed = confirmed;
    this.local = confirmed.topics;
  }

  /** A new outline: text changes wait for a pause in the typing, structure changes are saved at once. */
  change(topics: Outline, kind: ChangeKind): void {
    if (this.disposed) {
      return;
    }
    this.local = topics;
    if (this.state === 'conflict' || this.state === 'gone') {
      this.storeDraft();
      return;
    }
    if (kind === 'structure') {
      this.flush();
      return;
    }
    if (this.state === 'saved') {
      this.setState('pending');
    }
    this.firstUnsentAt ??= Date.now();
    clearTimeout(this.textTimer);
    const untilMaxWait = this.firstUnsentAt + MAX_TEXT_WAIT_MS - Date.now();
    this.textTimer = setTimeout(
      () => {
        this.textTimer = undefined;
        this.flush();
      },
      Math.max(0, Math.min(TEXT_DELAY_MS, untilMaxWait)),
    );
  }

  /** The connection is back ("online" event): try now instead of waiting for the next retry. */
  retryNow(): void {
    if (this.state === 'offline' || this.state === 'retrying') {
      this.flush();
    }
  }

  /**
   * Resumes the draft found when opening the notebook: sent when it starts from the server's version, a conflict
   * when the server moved on with other contents, discarded when the server already has it.
   */
  recover(draft: Draft): DraftOutcome {
    const outcome = draftOutcome(this.confirmed, draft);
    if (outcome === 'discarded') {
      this.deps.drafts.remove();
    } else if (outcome === 'applied') {
      this.change(draft.topics, 'structure');
    } else {
      this.local = draft.topics;
      this.showConflict(this.confirmed, draft.baseVersion);
    }
    return outcome;
  }

  /** Conflict: these changes replace the other version. */
  keepMine(): void {
    if (!this.theirs) {
      return;
    }
    this.confirmed = this.theirs;
    this.theirs = null;
    this.setState('pending');
    this.flush();
  }

  /** Conflict: drops the local changes and returns the other version. */
  takeTheirs(): Outline {
    if (this.theirs) {
      this.confirmed = this.theirs;
      this.local = this.theirs.topics;
      this.theirs = null;
      this.deps.drafts.remove();
      this.setState('saved');
    }
    return this.local;
  }

  /** The page is being hidden or closed: keeps the unsaved changes on this device. */
  flushDraft(): void {
    if (!sameContent(this.local, this.confirmed.topics)) {
      this.storeDraft();
    }
  }

  /** True when some change is not confirmed by the server yet. */
  hasUnsavedChanges(): boolean {
    return !sameContent(this.local, this.confirmed.topics);
  }

  /**
   * The editor closes: sends what was waiting for a pause in the typing and keeps every unsaved change as a draft.
   * Answers that arrive afterwards are ignored; the draft covers them (it is discarded when the server has it).
   */
  leave(): void {
    this.flushDraft();
    if (this.textTimer !== undefined) {
      this.flush();
    }
    this.dispose();
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimers();
  }

  private flush(): void {
    if (this.disposed || this.state === 'conflict' || this.state === 'gone') {
      return;
    }
    this.clearTimers();
    if (this.inFlight) {
      this.sendAgain = true;
      return;
    }
    this.firstUnsentAt = null;
    const snapshot = this.local;
    if (sameContent(snapshot, this.confirmed.topics)) {
      this.done();
      return;
    }
    this.storeDraft();
    const problem = outlineProblem(snapshot);
    if (problem) {
      this.setState('invalid', { problem });
    } else if (this.deps.isOnline()) {
      void this.send(snapshot);
    } else {
      this.scheduleRetry('offline');
    }
  }

  private async send(snapshot: Outline): Promise<void> {
    this.inFlight = true;
    this.sendAgain = false;
    this.setState('saving');
    const outcome = await this.attempt(snapshot);
    this.inFlight = false;
    if (!this.disposed) {
      outcome();
    }
  }

  private async attempt(snapshot: Outline): Promise<() => void> {
    try {
      const { version } = await this.deps.save({
        version: this.confirmed.version,
        topics: normalizeOutline(snapshot),
      });
      return () => this.confirm({ version, topics: snapshot });
    } catch (error) {
      return isProblem(error, ProblemType.conflict)
        ? this.afterConflict(snapshot)
        : () => this.fail(error);
    }
  }

  /** 409: when the server already has what was sent or what is here (a lost answer), continue from its version. */
  private async afterConflict(sent: Outline): Promise<() => void> {
    try {
      const latest = await this.deps.fetchLatest();
      const alreadyThere =
        sameContent(latest.topics, sent) || sameContent(latest.topics, this.local);
      return alreadyThere
        ? () => this.confirm(latest)
        : () => this.showConflict(latest, this.confirmed.version);
    } catch (error) {
      return () => this.fail(error);
    }
  }

  private confirm(confirmed: Confirmed): void {
    this.confirmed = confirmed;
    this.retries = 0;
    if (sameContent(this.local, confirmed.topics)) {
      this.done();
      return;
    }
    this.storeDraft();
    if (this.sendAgain || this.textTimer === undefined) {
      this.flush();
    } else {
      this.setState('pending');
    }
  }

  private fail(error: unknown): void {
    if (!(error instanceof ApiError)) {
      this.scheduleRetry(error instanceof TypeError ? 'offline' : 'retrying');
      return;
    }
    const { status, code } = error.problem;
    if (status === 404) {
      this.deps.drafts.remove();
      this.setState('gone');
    } else if (status === 401) {
      // The session ended: the draft stays and is resumed after logging in again.
      this.setState('pending');
    } else if (status !== 400 && status !== 422) {
      this.scheduleRetry('retrying');
    } else if (this.sendAgain) {
      this.flush(); // something changed meanwhile: try with it
    } else {
      this.setState('rejected', { code });
    }
  }

  private showConflict(theirs: Confirmed, baseVersion: number): void {
    this.clearTimers();
    this.theirs = theirs;
    this.conflictBase = baseVersion;
    this.setState('conflict');
  }

  private scheduleRetry(state: 'offline' | 'retrying'): void {
    const delay = RETRY_DELAYS_MS[Math.min(this.retries, RETRY_DELAYS_MS.length - 1)];
    this.retries++;
    this.sendAgain = false;
    this.setState(state, { draftStored: this.draftStored });
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      this.flush();
    }, delay);
  }

  private done(): void {
    this.deps.drafts.remove();
    this.setState('saved');
  }

  private storeDraft(): void {
    this.draftStored = this.deps.drafts.save({
      baseVersion: this.theirs ? this.conflictBase : this.confirmed.version,
      topics: this.local,
    });
  }

  private clearTimers(): void {
    clearTimeout(this.textTimer);
    clearTimeout(this.retryTimer);
    this.textTimer = undefined;
    this.retryTimer = undefined;
  }

  private setState(state: SaveState, detail: Omit<SaveDetail, 'announce'> = {}): void {
    const changed = state !== this.state;
    const reconnected = state === 'saved' && this.disconnected;
    if (state === 'offline' || state === 'retrying') {
      this.disconnected = true;
    } else if (state === 'saved') {
      this.disconnected = false;
    }
    this.state = state;
    this.deps.onState(state, {
      ...detail,
      announce: changed && (ANNOUNCED.has(state) || reconnected),
    });
  }
}
