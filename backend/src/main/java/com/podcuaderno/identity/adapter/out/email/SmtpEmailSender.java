package com.podcuaderno.identity.adapter.out.email;

import com.podcuaderno.identity.application.port.out.EmailSender;
import com.podcuaderno.identity.domain.model.EmailAddress;
import com.podcuaderno.identity.domain.model.OpaqueToken;
import java.time.Instant;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/** Plain-text emails in Spanish through SMTP (Mailpit locally). Never logs the link: it contains the token. */
@Component
@EnableConfigurationProperties(MailProperties.class)
class SmtpEmailSender implements EmailSender {

    static final String VERIFICATION_SUBJECT = "Activa tu cuenta de Podcuaderno";
    static final String VERIFICATION_PATH = "/verificar-correo#token=";
    static final String RECOVERY_SUBJECT = "Restablece tu contraseña de Podcuaderno";
    static final String RECOVERY_PATH = "/restablecer-contrasena#token=";
    static final String EXISTING_ACCOUNT_SUBJECT = "Ya tienes una cuenta en Podcuaderno";
    static final String LOGIN_PATH = "/iniciar-sesion";
    static final String RECOVERY_REQUEST_PATH = "/recuperar-contrasena";

    private static final String VERIFICATION_TEXT = """
            Hola:

            Gracias por crear tu cuenta en Podcuaderno. Para activarla, abre este enlace:

            %s

            El enlace vence en 24 horas y solo sirve una vez. Si no creaste esta cuenta, ignora este mensaje.

            Equipo de Podcuaderno
            """;

    private static final String RECOVERY_TEXT = """
            Hola:

            Recibimos una solicitud para cambiar la contraseña de tu cuenta de Podcuaderno. Para elegir una nueva, abre este enlace:

            %s

            El enlace vence en 30 minutos y solo sirve una vez. Si no pediste el cambio, ignora este mensaje: tu contraseña sigue igual.

            Equipo de Podcuaderno
            """;

    private static final String EXISTING_ACCOUNT_TEXT = """
            Hola:

            Alguien intentó crear una cuenta en Podcuaderno con este correo.

            Si fuiste tú, no necesitas otra: ya tienes una cuenta. Para entrar, abre este enlace:

            %s

            ¿Olvidaste tu contraseña? Elige una nueva aquí:

            %s

            Si no fuiste tú, ignora este mensaje: no cambiamos nada y tu cuenta sigue segura.

            Equipo de Podcuaderno
            """;

    private final JavaMailSender mailSender;
    private final MailProperties properties;

    SmtpEmailSender(JavaMailSender mailSender, MailProperties properties) {
        this.mailSender = mailSender;
        this.properties = properties;
    }

    @Override
    public void sendVerificationEmail(EmailAddress to, OpaqueToken token, Instant expiresAt) {
        send(to, VERIFICATION_SUBJECT, VERIFICATION_TEXT.formatted(link(VERIFICATION_PATH, token)));
    }

    @Override
    public void sendPasswordResetEmail(EmailAddress to, OpaqueToken token, Instant expiresAt) {
        send(to, RECOVERY_SUBJECT, RECOVERY_TEXT.formatted(link(RECOVERY_PATH, token)));
    }

    @Override
    public void sendExistingAccountNotice(EmailAddress to) {
        String frontendUrl = properties.frontendUrl();
        send(
                to,
                EXISTING_ACCOUNT_SUBJECT,
                EXISTING_ACCOUNT_TEXT.formatted(frontendUrl + LOGIN_PATH, frontendUrl + RECOVERY_REQUEST_PATH));
    }

    private String link(String path, OpaqueToken token) {
        // The token goes in the fragment so it never reaches server logs or the Referer header (ADR-0009).
        return properties.frontendUrl() + path + token.value();
    }

    private void send(EmailAddress to, String subject, String text) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(properties.from());
        message.setTo(to.value());
        message.setSubject(subject);
        message.setText(text);
        mailSender.send(message);
    }
}
