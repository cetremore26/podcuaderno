package com.podcuaderno.identity.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.podcuaderno.identity.application.port.in.AccountDetails;
import com.podcuaderno.identity.domain.exception.AccountNotFoundException;
import com.podcuaderno.identity.domain.model.Consent;
import com.podcuaderno.identity.domain.model.ConsentId;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.PasswordHash;
import com.podcuaderno.identity.domain.model.User;
import com.podcuaderno.shared.domain.UserId;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class GetAccountServiceTests {

    private static final Instant CREATED = Instant.parse("2026-12-14T10:00:00Z");

    private final InMemoryUsers users = new InMemoryUsers();
    private final InMemoryConsents consents = new InMemoryConsents();
    private final GetAccountService service = new GetAccountService(users, consents);

    private User registered() {
        User user =
                User.register(UserId.newId(), new EmailAddress("ana@correo.com"), new PasswordHash("{fake}x"), CREATED);
        users.save(user);
        return user;
    }

    @Test
    void showsTheEmailTheCreationDateAndTheLastAcceptedPolicy() {
        User user = registered();
        consents.save(Consent.accept(ConsentId.newId(), user.id(), "1.1", CREATED.plusSeconds(600)));
        consents.save(Consent.accept(ConsentId.newId(), user.id(), "1.0", CREATED));
        consents.save(Consent.accept(ConsentId.newId(), UserId.newId(), "9.9", CREATED.plusSeconds(900)));

        AccountDetails details = service.get(user.id());

        assertThat(details.email()).isEqualTo("ana@correo.com");
        assertThat(details.createdAt()).isEqualTo(CREATED);
        assertThat(details.privacyPolicyVersion()).isEqualTo("1.1");
        assertThat(details.privacyPolicyAcceptedAt()).isEqualTo(CREATED.plusSeconds(600));
        assertThat(details.toString()).doesNotContain("ana@correo.com");
    }

    @Test
    void anAccountWithoutConsentShowsNoPolicy() {
        AccountDetails details = service.get(registered().id());

        assertThat(details.privacyPolicyVersion()).isNull();
        assertThat(details.privacyPolicyAcceptedAt()).isNull();
    }

    @Test
    void aDeletedAccountIsNotFound() {
        UserId missing = UserId.newId();

        assertThatThrownBy(() -> service.get(missing)).isInstanceOf(AccountNotFoundException.class);
    }
}
