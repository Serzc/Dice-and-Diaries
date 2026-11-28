# QA_PROJECT.md: estado del Proyecto Integrado QA (IC-6831)

Documento vivo. Se actualiza en cada sesión de trabajo (ver reglas en `CLAUDE.md`). Entrega: 30-11-2026.

## Estado al 28-11-2026

### Qué pide el enunciado (`QA/Proyecto-Integrado-2026-II.pdf`)
- **Ficha del sistema**, alcance con exclusiones justificadas por riesgo.
- **ISO/IEC 25010:2023:** al menos 5 de 9 características. Las obligatorias son Adecuación funcional, Mantenibilidad y Seguridad. Elegidas además: Capacidad de interacción y Eficiencia de desempeño. Cada característica que queda fuera necesita una línea de justificación.
- **Métricas:** GQM por característica, y una ficha 25023 por métrica con fórmula, escala, herramienta, umbrales total/parcial/rechazo y la decisión que cambia según el resultado.
- **Plan de calidad:** objetivos, estrategia, niveles y tipos, riesgos, métricas, criterios de entrada y salida, recursos, cronograma, roles, herramientas, automatización.
- **Pruebas estáticas:** revisión de requisitos (29148, con acta y requisitos reescritos), revisión de código con al menos una inspección formal con roles, mantenibilidad con herramienta, deuda técnica con propuesta de pago.
- **Mínimos por equipo:**
  - 2 RF y 1 RNF por integrante
  - Unitarias con cobertura
  - Integración que verifique el efecto de lado
  - E2E automatizadas
  - 3 escenarios UAT con 2 o más personas externas
  - 2 escenarios de carga con umbral previo
  - 6 verificaciones de seguridad
  - 1 prueba de usabilidad con 3 personas y WCAG 2.2 AA en 3 pantallas
  - Todos los defectos registrados
- **Casos de prueba** con este formato: ID, nombre, objetivo, requerimiento, tipo y nivel, prioridad, característica 25010, precondiciones, datos, pasos o prueba automatizada, resultado esperado, resultado obtenido, estado, evidencia, responsable.
- **Matriz de trazabilidad:** requerimiento, característica, caso, tipo y nivel, prueba automatizada, resultado, defecto y responsable. La columna *Responsable* es la base de la nota individual.
- **Defectos:** ID, título, descripción, severidad, prioridad, pasos, esperado, actual, evidencia, estado, responsable y caso que lo encontró.
- **Informe final** con todas las secciones del enunciado, incluida la recomendación de liberación.

### Hecho
Ambos se generaron desde el vault de Obsidian del dueño, en `copilot/projects/QA course/outputs/`:
- **Plan** (`Plan QA Dice and Diaries.md`): ficha, RF/RNF, características, métricas resumidas, responsables, estrategia, criterios y cronograma.
- **Bitácora** (`Progreso QA.md`).

| Tipo | Archivo | Resultado |
|---|---|---|
| Unitarias | `tests/unit/characterDataAdapter.test.js` | 22/23. Cobertura `src/utils`: 82.4 % sentencias, 66.7 % ramas. Falla la frontera de `spellSlots` con 10 o más (DEF-03). `dataTransformers.js` tiene 0 % y parece código muerto |
| Integración | `tests/integration/db.integration.test.js` | 5/5 (RF-01, RF-05, RF-06), verificando las filas en la BD |
| Seguridad | mismo archivo, SEC-01..06 | **0/6**: contraseña en texto plano, listado de usuarios ajenos, no miembro desactiva campaña, código `%` une a cualquier campaña, notas privadas y susurros legibles |
| E2E | `tests/requirements.spec.js` (venía del repo) | 15/15 sobre el stub |
| Accesibilidad | `tests/a11y.spec.js` (axe) | 0/3 (login, campañas, personajes) |
| Carga | `tests/perf/campaigns-load.js`, `chat-load.js` | Ambas aprobadas: p95 de 107 ms con 50 VU y de 21 ms con 20 VU. Solo REST local; Realtime no se midió |
| Estática | ESLint, npm audit | 113 problemas (111 errores); 15 vulnerabilidades (9 altas) |

### Defectos candidatos (falta registrarlos formalmente)
| ID | Sev. | Resumen |
|---|---|---|
| DEF-01 | Crítica | Contraseñas en texto plano (`db.js:256`, `:272`) |
| DEF-02 | Crítica | Sin RLS en tablas; la anon key lee y escribe todo |
| DEF-06 | Crítica | La sesión es el objeto usuario en `localStorage`; editarlo suplanta a otro usuario |
| DEF-07 | Alta | `.env` versionado en git; hay que rotar la llave |
| DEF-08 | Alta | `joinCampaignByCode` usa `.ilike()`: el código `%` une a cualquier campaña |
| DEF-09 | Alta | Filtro de notas privadas y susurros solo en el cliente |
| DEF-03 | Media | `serializeSpellSlots` con 10 o más ranuras rompe el formato `varchar(18)` |
| DEF-10 | Media | `Campaign.active` significa a la vez "borrada" y "sesión iniciada" |
| DEF-15 | Media | Las migraciones no instalan desde cero (instalabilidad) |
| DEF-13 | Media | Contraste insuficiente en el login (axe, 1.4.3) |
| DEF-14 | Media | `label-content-name-mismatch` en campañas y personajes (axe, 2.5.3) |
| DEF-04 | Baja | La cantidad de dados no respeta `max=20` |
| DEF-05 | Baja | Con ventaja o desventaja se guarda la notación `${count}dN` aunque se tiran 2 dados |
| DEF-11 | Baja | `lib/supabase.js` imprime la URL y parte de la llave en consola |
| DEF-12 | Baja | Código de invitación con `Math.random`, sin verificar que sea único |

**La recomendación de liberación esperada es no liberar**, por DEF-01, 02 y 06.

### Falta
1. **Nombrar a los integrantes 3 y 4** y confirmar el reparto de RF/RNF.
2. E2E nuevas: RF-07 (permisos GM), RF-11 (visibilidad de notas), RF-14 (dados), RF-15 (susurros), RF-16 (planificador). Hoy RF-09, 10 y 12 tienen solo unitarias o E2E parciales.
3. Seguridad: probar XSS (RNF-03) de forma dinámica en chat y notas, y la suplantación vía `localStorage` (DEF-06). Opcional: ZAP pasivo.
4. Mantenibilidad: SonarCloud hecho (`SonarCloudResults.md`, con interpretación y propuesta de pago). Falta: complejidad por función con la regla `complexity` de ESLint, asignar un Quality Gate y reanalizar excluyendo `coverage/` y `QA/`.
5. Documentos:
   - Acta de revisión 29148
   - Fichas 25023 completas
   - Casos de prueba en el formato oficial
   - Matriz de trazabilidad
   - Registro formal de defectos
6. Pruebas con personas:
   - 3 escenarios UAT con 2 externos
   - Usabilidad con 3 personas
   - Revisión manual con teclado y NVDA de 3 pantallas
   - Inspección formal de `db.js` y `AuthContext.jsx` con roles
7. Informe final (todas las secciones del enunciado) antes del 30-11.
8. Apagar Supabase local al terminar. La BD local tiene unos 16 000 mensajes de la prueba de carga.

Los cambios de QA en el repo **no tienen commit**:
- `package.json` / `package-lock.json`: vitest, coverage-v8, @axe-core/playwright y scripts
- `vitest.config.js`
- `playwright.config.js` (`testMatch`)
- `tests/unit|integration|perf/`, `tests/a11y.spec.js`
- `QA/supabase-local/`

---

## Bitácora
Una línea por acción, la más reciente arriba: `- DD-MM-YYYY · <agente o persona> · <qué se hizo>`. Las consideraciones van con el prefijo **Ojo:**.

- 28-11-2026 · Claude · Cambios de `InformeCambios.md` aplicados al `.docx` local (respaldo en `QA/Informe-QA-Dice-and-Diaries.docx.bak`); falta copiarlos a SharePoint.
- 28-11-2026 · Claude · Revisado el informe (`Informe-QA-Dice-and-Diaries.docx`, sin modificar). Cambios de SonarCloud para copiar a mano en `InformeCambios.md` (secciones 7, 8.5, 9, 10, 11, 12, 13, 14, 16, 17 y 18). Propuestos DEF-19..22.
- 28-11-2026 · Claude · ESLint `complexity` > 10: 20 funciones (máx. 51, `CreatureSheetPage.jsx:469`); STA-02 pasa a Fallido. DEF-18 confirmado (sin imports).
- 28-11-2026 · Claude · **Ojo:** el informe ya tiene 18 defectos y 51 casos; quedan muchos `[COMPLETAR]` (actas, UAT, E2E nuevas, SEC-07/08, REL-01).
- 28-11-2026 · Claude · Análisis SonarCloud extraído por API en `SonarCloudResults.md`. En `src`: 30 bugs (Reliability C), 74 smells, deuda de 313 min (0.1 %), duplicación de 0.9 %. Mantenibilidad: falta medir la complejidad por función con ESLint.
- 28-11-2026 · Claude · **Ojo:** SonarCloud da Seguridad A con 0 vulnerabilidades, pero las pruebas dinámicas fallaron 6/6. El análisis estático no ve RLS ni contraseñas; decirlo en el informe.
- 28-11-2026 · Claude · **Ojo:** `dice-and-diaries/coverage/` quedó versionado y SonarCloud lo analiza; agregarlo a `.gitignore` y a `sonar.exclusions`. El proyecto no tiene Quality Gate asignado.
- 28-11-2026 · Claude · **Ojo:** SonarCloud marca 38 labels sin control (S6853) y otros 11 issues de accesibilidad; contradice el informe de accesibilidad (3.3.2 con nota 4).
- 28-11-2026 · Claude · Creado CLAUDE.md (estático) y QA_PROJECT.md (vivo).
- 28-11-2026 · Claude · **Ojo:** el informe de accesibilidad da 4/4 a 1.4.3 (contraste) y 2.5.3 (etiqueta en nombre), pero axe falla justo en esos dos criterios (login, campañas, personajes). Hay que mencionarlo en el informe.
- 27-11-2026 · Claude · Plan, RF/RNF reconstruidos, unitarias, integración, seguridad, axe, k6 y Supabase local (detalle arriba).
- 27-11-2026 · Claude · **Ojo:** las migraciones originales no instalan; por eso existe `QA/supabase-local/`.
- 27-11-2026 · Claude · **Ojo:** `.env` versionado; la llave de Supabase debe rotarse.
