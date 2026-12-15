/**
 * Notebooks: notebooks, topics and concepts, with their editing and ownership rules.
 * Communicates with other modules only through domain events (ADR-0003, ADR-0008); listens to identity to erase the
 * notebooks of a deleted account (ADR-0017).
 */
@ApplicationModule(
        displayName = "Notebooks",
        allowedDependencies = {"shared", "identity :: events"})
package com.podcuaderno.notebooks;

import org.springframework.modulith.ApplicationModule;
