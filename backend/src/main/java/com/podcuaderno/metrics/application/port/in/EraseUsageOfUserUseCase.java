package com.podcuaderno.metrics.application.port.in;

/** Erases the usage events of a deleted account (HU-04, ADR-0017). */
public interface EraseUsageOfUserUseCase {

    /** Idempotent: a user without usage events changes nothing. */
    void erase(EraseUsageOfUserCommand command);
}
