package com.podcuaderno.identity.application.service;

import com.podcuaderno.identity.application.port.in.AccountDetails;
import com.podcuaderno.identity.application.port.in.GetAccountUseCase;
import com.podcuaderno.identity.application.port.out.ConsentRepository;
import com.podcuaderno.identity.application.port.out.UserRepository;
import com.podcuaderno.identity.domain.exception.AccountNotFoundException;
import com.podcuaderno.identity.domain.model.Consent;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.util.Comparator;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
class GetAccountService implements GetAccountUseCase {

    private final UserRepository users;
    private final ConsentRepository consents;

    GetAccountService(UserRepository users, ConsentRepository consents) {
        this.users = users;
        this.consents = consents;
    }

    @Override
    public AccountDetails get(UserId requester) {
        User user = users.findById(requester).orElseThrow(AccountNotFoundException::new);
        Optional<Consent> latest =
                consents.findByUserId(requester).stream().max(Comparator.comparing(Consent::acceptedAt));
        return new AccountDetails(
                user.email().value(),
                user.createdAt(),
                latest.map(Consent::policyVersion).orElse(null),
                latest.map(Consent::acceptedAt).orElse(null));
    }
}
