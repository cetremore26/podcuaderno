# Gestión de interesados y del proyecto

**Proyecto:** Podcuaderno
**Versión:** 0.9 (borrador)
**Fecha:** 26 de diciembre de 2026
**Autor:** Sebastián

---

## 1. Propósito

Este documento define quién tiene interés en el proyecto, cómo se comunica el avance y cómo se planea, controla y cierra el trabajo. Es proporcional a un proyecto de una persona: cada práctica se incluye solo si aporta.

## 2. Gestión de interesados

### 2.1 Registro de interesados

| ID | Interesado | Rol | Interés | Influencia | Expectativa principal |
|---|---|---|---|---|---|
| I-01 | Sebastián | Patrocinador, Product Owner y desarrollador | Alto | Alta | Un producto útil, una pieza fuerte de portafolio y, si hay demanda, ingresos. |
| I-02 | Estudiantes (usuarios gratuitos) | Usuarios | Alto | Media | Convertir sus apuntes en audio de forma fácil y gratuita, con sus datos protegidos. |
| I-03 | Usuarios de la beta (20 personas) | Probadores | Medio | Alta | Que su opinión se tenga en cuenta. Su comportamiento decide si se construye la v2. |
| I-04 | Suscriptores premium (v2) | Clientes | Alto | Alta | Voz natural, cobros claros y fáciles de cancelar. |
| I-05 | Reclutadores y empresas con trabajo remoto | Evaluadores del portafolio | Medio | Alta | Ver un producto en producción, código limpio y decisiones justificadas. |
| I-06 | Mentores o revisores externos | Revisores de código | Medio | Media | Pull requests pequeños y claros. |
| I-07 | Proveedor de hosting | Infraestructura | Bajo | Alta | Uso dentro del plan contratado. |
| I-08 | Microsoft (Azure AI Speech) y Mercado Pago (v2) | Proveedores | Bajo | Alta | Uso conforme a sus términos. |
| I-09 | Superintendencia de Industria y Comercio (SIC) | Autoridad de protección de datos | Bajo | Alta | Cumplimiento de la Ley 1581 de 2012. |
| I-10 | DIAN (v2) | Autoridad tributaria | Bajo | Alta | Facturación y tributación correctas por las suscripciones. |

### 2.2 Matriz poder / interés

| | Interés bajo | Interés alto |
|---|---|---|
| **Poder alto** | **Mantener satisfechos:** I-07, I-08, I-09, I-10. Cumplir términos, leyes y límites; revisar antes de cada versión. | **Gestionar de cerca:** I-01, I-03, I-04, I-05. Beta con seguimiento directo; README y producto pensados para I-05. |
| **Poder bajo** | **Monitorear:** sin interesados actualmente. | **Mantener informados:** I-02, I-06. Novedades en la aplicación y en las notas de versión. |

### 2.3 Plan de comunicación

| Qué | Para quién | Canal | Frecuencia | Responsable |
|---|---|---|---|---|
| Estado del backlog y del sprint | I-01 | GitHub Projects | Continuo | I-01 |
| Invitación, instrucciones y novedades de la beta | I-03 | Grupo de WhatsApp de la beta y correo | Semanal durante la beta | I-01 |
| Encuesta de la beta | I-03 | Formulario en línea | Al día 7 y al día 30 | I-01 |
| Reporte de errores y sugerencias | I-02, I-03 | Botón "Reportar un problema" en la aplicación | Cuando ocurra | Usuario |
| Notas de versión | I-02, I-05 | Página "Novedades" y GitHub Releases | Cada versión | I-01 |
| Solicitud de revisión | I-06 | Pull request | Por historia | I-01 |
| Presentación del proyecto | I-05 | README, demo en video y publicación en LinkedIn | Al lanzar la v1.0.0 | I-01 |
| Cambios en la política de datos | I-02, I-03 | Aviso en la aplicación y correo | Cuando cambie | I-01 |

Las notas de versión se escriben en [`docs/notas-de-version.md`](notas-de-version.md), una sección por versión, y se copian en GitHub Releases. La página «Novedades» dentro de la aplicación queda pendiente: se hará antes de la beta.

## 3. Metodología de trabajo

**Scrumban adaptado a una sola persona:**

- **De Scrum:** sprints de 2 semanas con objetivo, planeación corta, revisión y retrospectiva escrita.
- **De Kanban:** tablero *Backlog · Listo · En progreso · En revisión · Hecho* con límite de **2 tareas en progreso**.
- **Lo que no se hace:** no hay Daily Scrum. Se reemplaza por una nota de 2 líneas en el issue activo al terminar cada sesión de trabajo: qué se hizo y qué sigue.

| Evento | Duración máxima | Resultado |
|---|---|---|
| Planeación del sprint | 30 min | Objetivo del sprint e historias en el tablero. |
| Revisión del sprint | 20 min | Video corto o capturas de lo construido; versión publicada si aplica. |
| Retrospectiva | 15 min | `docs/retros/sprint-N.md`: qué funcionó, qué no, qué cambiar. |
| Revisión de riesgos | 10 min | Registro de riesgos actualizado (dentro de la planeación). |

### 3.1 Flujo de trabajo en Git

- Monorepo con carpetas `frontend/`, `backend/` y `docs/`.
- Gitflow (ADR-0006): `main` (producción) y `develop` (integración). Ramas `feature/`, `docs/`, `chore/` y `ci/` desde `develop`, con slug en inglés (`feature/notebook-crud`), integradas por pull request con `--no-ff`. Ramas `release/x.y.z` y `hotfix/x.y.z` hacia `main`.
- Conventional Commits en inglés con ámbito (`feat(notebooks): ...`).
- `main` y `develop` protegidas. El despliegue a producción se hace al crear la etiqueta `vX.Y.Z` en `main` (versionado semántico).

## 4. Cronograma

Supuesto de capacidad: 6 a 8 horas por semana. El Sprint 1 dura 4 semanas por las festividades.

```mermaid
gantt
    title Podcuaderno - plan hasta v1.0.0 y decisión de v2
    dateFormat  YYYY-MM-DD
    axisFormat  %d %b
    section Planeación
    Acta, requisitos y backlog          :done, p1, 2026-11-25, 5d
    section Sprints
    S0 - spikes y base                  :s0, 2026-11-30, 14d
    S1 - cuentas y cuadernos            :s1, 2026-12-14, 28d
    S2 - importación                    :s2, 2027-01-11, 14d
    S3 - editor (v0.1.0)                :s3, 2027-01-25, 14d
    S4 - Word y generación de voz       :s4, 2027-02-08, 14d
    S5 - exportación (v0.2.0)           :s5, 2027-02-22, 14d
    S6 - invitado, métricas, UX         :s6, 2027-03-08, 14d
    S7 - seguridad y producción (v0.3.0):s7, 2027-03-22, 14d
    S8 - beta (v1.0.0)                  :s8, 2027-04-05, 14d
    Medición de la beta                 :b1, 2027-04-18, 30d
    section Hitos
    Spikes validados                    :milestone, m0, 2026-12-13, 0d
    v0.1.0                              :milestone, m1, 2027-02-07, 0d
    v0.2.0                              :milestone, m2, 2027-03-07, 0d
    v0.3.0                              :milestone, m3, 2027-04-04, 0d
    v1.0.0                              :milestone, m4, 2027-04-18, 0d
    Decisión sobre la v2                :milestone, m5, 2027-05-18, 0d
```

El detalle de historias por sprint está en el documento 03, sección 4.

## 5. Gestión de riesgos

Escala de 1 (bajo) a 3 (alto). Exposición = probabilidad × impacto.

| ID | Riesgo | P | I | Exp. | Respuesta | Disparador |
|---|---|---|---|---|---|---|
| R-01 | La voz en el navegador es demasiado lenta o de mala calidad en celulares. | 2 | 3 | 6 | **Mitigar:** spike HU-14 hecho (ADR-0018). En un iPhone 15 Pro, 20 000 caracteres tardan 6,0 min con Supertonic F3 int8 y 1,9 min con davefx, con MOS 4,6 (1 evaluador). **Sprint 4 (ADR-0021):** en la aplicación, el mismo iPhone generó un cuaderno de 20 000 caracteres en unos 6 min con F3 y 4 hilos, igual que en el spike. Falta medir en un celular de gama media y en Android antes de la v0.2.0. **Contingencia:** probar menos pasos de Supertonic (hoy 8), recomendar davefx o generar desde computador; en último caso, voz gratuita en el servidor (aumenta el costo de hosting). | > 10 min para 20 000 caracteres en un celular de gama media. |
| R-02 | Los modelos de voz gratuitos no tienen licencia para uso comercial. | 1 | 3 | 3 | **Evitar:** revisado en el spike (ADR-0018) e inventario en `docs/licencias.md`. Supertonic 2 es OpenRAIL-M (comercial con las restricciones del anexo A: aviso de voz sintética y restricciones en los términos de uso) y davefx es CC0. Las obligaciones de espeak-ng (GPL-3.0-or-later) de la voz opcional van en R-14. | Licencia "no comercial" o sin licencia clara; un repositorio de modelo que cambie su licencia. |
| R-03 | Falta de tiempo por trabajo y estudio. | 3 | 2 | 6 | **Mitigar:** límite WIP de 2, historias ≤ 8 puntos, orden de recorte definido. **Contingencia:** mover la v1.0.0 máximo 4 semanas. | Velocidad < 8 puntos dos sprints seguidos. |
| R-04 | La detección de temas falla con apuntes desordenados. | 3 | 2 | 6 | **Mitigar:** vista previa antes de guardar y editor completo (HU-11). | Usuarios de la beta reportan que tuvieron que reorganizar todo. |
| R-05 | Nadie usa la aplicación o nadie vuelve. | 2 | 2 | 4 | **Aceptar y aprender:** la beta existe para medirlo; el proyecto conserva su valor como portafolio. | No se cumple OE-5. |
| R-06 | Filtración de datos o acceso a cuadernos ajenos. | 1 | 3 | 3 | **Evitar:** control de acceso por dueño probado en cada endpoint, OWASP ZAP, SonarQube, escaneo de secretos. **Contingencia:** plan de respuesta a incidentes y aviso a los usuarios afectados. | Alerta de seguridad o reporte de un usuario. |
| R-07 | Incumplimiento de la Ley 1581 de 2012. | 1 | 3 | 3 | **Evitar:** política publicada, consentimiento registrado, eliminación de cuenta (HU-04, HU-05). | Revisión previa al lanzamiento. |
| R-08 | Safari en iPhone limita la memoria o las descargas y falla el armado del M4B. | 1 | 2 | 2 | **Mitigar:** spike HU-15 hecho (ADR-0019). En un iPhone 15 Pro, el M4B de 60 min se armó en 7,9 s (16,2 MB) y el de 90 min en 11,5 s (24,3 MB), escribiendo por partes en OPFS; BookPlayer muestra capítulos, tildes y portada. **Contingencia:** MP3 por tema, también probado (60 min en 10,9 s). | Error de memoria con un cuaderno real o en un celular de gama media. |
| R-09 | Abuso: creación masiva de cuentas o archivos maliciosos. | 2 | 2 | 4 | **Mitigar:** verificación de correo, límite de peticiones, límites de tamaño y validación de archivos. | Picos anormales en el panel de métricas. |
| R-10 | El hosting supera el presupuesto de 10 USD al mes. | 2 | 1 | 2 | **Mitigar:** ADR de hosting en el Sprint 7 comparando opciones; voz gratuita sin carga en el servidor. | Factura > 10 USD. |
| R-11 | (v2) Obligaciones tributarias o contractuales de cobrar en Colombia. | 2 | 3 | 6 | **Evitar:** asesoría contable antes de construir la v2. | Inicio de la planeación de la v2. |
| R-12 | (v2) El costo de la voz premium supera el precio del plan. | 2 | 3 | 6 | **Mitigar:** definir límites con los datos reales de la beta y el precio oficial por carácter. | Margen negativo en la simulación de planes. |
| R-13 | El nombre "Podcuaderno" ya está registrado como marca o alguien registra el dominio antes. | 1 | 2 | 2 | **Mitigar:** consulta en la SIC y revisión de redes en el Sprint 0; comprar el dominio apenas se validen las pruebas de concepto. **Contingencia:** usar la segunda opción de nombre (Escuchapuntes). | Resultado positivo en la búsqueda de marcas. |
| R-14 | Se publica la app sin cumplir las licencias: el proyecto aún no tiene licencia elegida (no hay archivo `LICENSE`), la voz opcional davefx distribuye espeak-ng (GPL-3.0-or-later), los codificadores WebAssembly incluyen FFmpeg y LAME (LGPL) y Supertonic exige las restricciones del anexo A de OpenRAIL-M en los términos de uso. | 2 | 3 | 6 | **Evitar:** antes de la v0.2.0, un ADR con la licencia del proyecto (RNF-14), una página de licencias con atribuciones, los textos de las licencias y enlaces al código fuente de espeak-ng, FFmpeg y LAME, y términos de uso con el anexo A. **Contingencia:** quitar davefx (las voces por defecto no usan GPL). **Sprint 4 (ADR-0021):** el build no incluye código GPL (solo Supertonic) y una prueba de arquitectura lo impide hasta que exista el ADR de licencia; la pantalla del audio avisa que la voz es generada por computador. El ADR de licencia (ADR-0022) se decide antes del 22 de febrero de 2027 (inicio del Sprint 5). | Fecha de la v0.2.0 sin ese ADR ni la página de licencias. |
| R-15 | El navegador se queda sin memoria o sin espacio: Safari dio «Out of memory» al cargar varias voces en una página, OPFS acumuló unos 580 MB de temporales y Safari puede borrar los datos de un sitio que no se usa. | 2 | 2 | 4 | **Mitigar:** una sola voz cargada a la vez (liberar el motor y su Worker), borrar los temporales de OPFS después de guardar, pedir almacenamiento persistente (`navigator.storage.persist()`) y mostrar el espacio usado; si los modelos se borran, se vuelven a descargar. **Sprint 4 (ADR-0021):** el audio ocupa unos 4 KB por carácter (WAV de 16 bits a 22 050 Hz en OPFS); la pantalla muestra la estimación, el espacio libre y lo ocupado, permite borrarlo y lo limpia al eliminar el cuaderno o la cuenta; tras dos cierres seguidos en el mismo concepto no sigue sola y sugiere un computador. En el iPhone 15 Pro, el cuaderno de 20 000 caracteres se generó sin errores de memoria y siguió solo después de cerrar Safari. | Errores de memoria o de cuota en las métricas o en la beta. |
| R-16 | Los modelos de voz dependen de repositorios de terceros: el de Supertonic 2 está archivado y la versión int8 la publica la cuenta personal del autor de sherpa-onnx; pueden desaparecer o cambiar. | 2 | 3 | 6 | **Mitigar:** revisión fija y SHA-256 verificado, para que un cambio no pase en silencio. Antes de la v0.3.0, copiar los archivos de esa revisión a un almacenamiento propio (ADR de hosting) y servirlos desde ahí. | Una descarga de modelo falla o el hash no coincide. |
| R-17 | Un DOCX malicioso o enorme (bomba ZIP, entidades externas en el XML o un documento que dispara la memoria de la JVM al leerlo con Apache POI). | 1 | 2 | 2 | **Evitar:** límites de `ZipSecureFile` (compresión mínima, tamaño y número de entradas, caracteres de texto), corte con `text-too-long` al pasar de 400 000 caracteres, analizadores XML sin entidades externas, nunca un 500 y el límite de 5 MB de nginx, con pruebas para cada caso (ADR-0020). Implementado en el Sprint 4: las pruebas de integración responden 422 y nunca 500 con cada archivo inválido. | Errores de memoria del backend o picos de CPU en `/api/v1/imports`. |
| R-18 | El aislamiento entre orígenes (COEP `require-corp`) bloquea recursos o `iframe` de terceros sin CORP; por ejemplo, un checkout de pagos embebido en la v2. | 2 | 1 | 2 | **Aceptar:** documentado en ADR-0021. Cuando llegue la v2, usar flujos de pago por redirección o aislar solo las rutas del audio. En el Sprint 4 ningún recurso propio quedó bloqueado: el E2E y el iPhone por el túnel funcionan con COEP. | Un recurso de terceros que no carga en la consola del navegador. |

## 6. Control de cambios

1. Toda solicitud de cambio se registra como issue con la etiqueta `cambio`: qué cambia, por qué y qué requisitos afecta.
2. El Product Owner evalúa el impacto en alcance, fecha, costo y riesgos.
3. Si afecta un requisito **M**, la fecha de una versión o una decisión técnica, se registra un ADR en `docs/adr/` y se actualizan los documentos afectados con una nueva versión en su historial.
4. Los cambios menores (redacción, historias **C**) se aprueban directamente en el tablero.

**Ejemplo real:** la versión 0.2 de estos documentos se generó por un cambio de alcance aprobado el 25 de noviembre de 2026. El producto pasó de herramienta de línea de comandos para programadores a aplicación web para cualquier persona.

## 7. Gestión de la calidad

| Aspecto | Práctica | Herramientas |
|---|---|---|
| Backend | Pruebas unitarias y de integración con base de datos real en contenedor; estilo de código. | JUnit Jupiter 6, Mockito, Testcontainers, JaCoCo, Spotless |
| Frontend | Pruebas de componentes y de hooks clave; estilo de código. | Vitest, Testing Library, ESLint, Prettier |
| Extremo a extremo | Flujo principal: registrarse, importar, editar, generar y descargar. | Playwright |
| Calidad estática | Análisis en cada pull request. | SonarCloud |
| Seguridad | Escaneo dinámico antes de cada versión; dependencias y secretos. | OWASP ZAP, Dependabot, escaneo de secretos de GitHub |
| Usabilidad y accesibilidad | Prueba con 5 usuarios; auditoría automática. | Sesiones observadas, Lighthouse |

## 8. Gestión de costos

| Recurso | v1.0 | v2 |
|---|---|---|
| Voz | 0 USD (navegador) | Por carácter, según el precio oficial de Azure. |
| Hosting del backend y PostgreSQL | Dentro del tope de 10 USD al mes | Se recalcula según el uso. |
| Dominio | Dentro del tope de 10 USD al mes (prorrateado) | — |
| Correo transaccional (verificación y recuperación) | Plan gratuito de Resend por SMTP (ADR-0012) | Se recalcula. |
| GitHub (código, Actions, Projects) | 0 USD | 0 USD |
| Pagos | — | Comisión de Mercado Pago por transacción. |

**Control:** revisión mensual de la factura y alerta de presupuesto en el proveedor de hosting. Antes de la v2 se construye una hoja de cálculo de planes con costo por usuario, precio y margen, con los datos reales de la beta.

## 9. Métricas de seguimiento

| Métrica | Meta |
|---|---|
| Velocidad (puntos por sprint de 2 semanas) | 11 a 14 |
| Historias **M** terminadas al cierre de la v1.0 | 100 % |
| Cobertura de la lógica del backend | ≥ 80 % |
| Hallazgos críticos o altos de seguridad | 0 |
| Costo mensual de operación | ≤ 10 USD |
| Usuarios de la beta | 20 |
| Usuarios de la beta que generan un segundo audiolibro en 30 días | ≥ 30 % |
| Tiempo hasta el primer audiolibro (usuario nuevo) | < 5 minutos |

## 10. Cierre de la v1.0 y decisión sobre la v2

1. Verificar los criterios de aceptación del documento 02 y dejar la evidencia en el issue de cierre.
2. Medir la beta durante 30 días y redactar el informe con las métricas de OE-5 y los resultados de la encuesta.
3. Escribir `docs/lecciones-aprendidas.md`.
4. Actualizar el README con capturas, demo en video y enlace a la aplicación.
5. **Reunión de decisión (alrededor del 18 de mayo de 2027):** construir la v2, mejorar la v1.0, cambiar el enfoque o cerrar el proyecto como portafolio. La decisión y su justificación quedan en un ADR.

## Historial de versiones

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1 | 25 de noviembre de 2026 | Gestión de la herramienta de línea de comandos. |
| 0.2 | 25 de noviembre de 2026 | Reescrito para la aplicación web freemium: nuevos interesados (usuarios, autoridades), riesgos, cronograma de 20 semanas y punto de decisión de la v2. |
| 0.3 | 26 de noviembre de 2026 | Nombre definitivo Podcuaderno y riesgo R-13 sobre la marca. |
| 0.4 | 26 de noviembre de 2026 | Flujo de trabajo Gitflow (ADR-0006); herramientas de calidad definidas (Spotless, SonarCloud). |
| 0.5 | 26 de noviembre de 2026 | Proveedor de correo transaccional: Resend por SMTP (ADR-0012). |
| 0.6 | 15 de diciembre de 2026 | Las notas de versión viven en `docs/notas-de-version.md` y en GitHub Releases; la página «Novedades» queda pendiente (§2.3). |
| 0.7 | 26 de diciembre de 2026 | Resultado del spike HU-14 en R-01 y R-02 (ADR-0018). |
| 0.8 | 26 de diciembre de 2026 | Resultado del spike HU-15 en R-08 (ADR-0019); riesgos nuevos R-14 (licencias), R-15 (memoria y almacenamiento del navegador) y R-16 (modelos alojados por terceros). |
| 0.9 | 26 de diciembre de 2026 | Plan del Sprint 4 en R-14 y R-15 (ADR-0021); riesgos nuevos R-17 (DOCX malicioso, ADR-0020) y R-18 (aislamiento entre orígenes). |
| 0.10 | 26 de diciembre de 2026 | Cierre del Sprint 4: medición en la aplicación en R-01 y seguimiento de R-15, R-17 y R-18. |
