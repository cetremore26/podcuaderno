package com.podcuaderno.identity.application.port.in;

import com.podcuaderno.shared.domain.UserId;

/** The details of the requester's own account (CU-07). */
public interface GetAccountUseCase {

    AccountDetails get(UserId requester);
}
