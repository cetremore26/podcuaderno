package com.podcuaderno.identity.application.port.in;

/** Deletes an account and every personal data of it (HU-04, ADR-0017). */
public interface DeleteAccountUseCase {

    /** Idempotent: an account that no longer exists is already deleted. */
    void delete(DeleteAccountCommand command);
}
