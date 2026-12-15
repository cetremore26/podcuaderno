# syntax=docker/dockerfile:1
FROM eclipse-temurin:25-jdk AS build
WORKDIR /workspace
COPY gradlew settings.gradle.kts settings-gradle.lockfile build.gradle.kts gradle.lockfile ./
COPY gradle gradle
RUN chmod +x gradlew
# The Gradle distribution and every dependency of the jar live in their own layer, reused
# (locally and in CI through the GitHub Actions cache) until the build files change.
ENV GRADLE_USER_HOME=/gradle-home
RUN ./gradlew --no-daemon --quiet resolveDependencies
COPY src src
RUN ./gradlew --no-daemon --offline bootJar -x test
RUN java -Djarmode=tools -jar build/libs/podcuaderno.jar extract --destination extracted

FROM eclipse-temurin:25-jre
RUN groupadd --system app && useradd --system --gid app --no-create-home app
WORKDIR /app
COPY --from=build /workspace/extracted/ ./
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/podcuaderno.jar"]
