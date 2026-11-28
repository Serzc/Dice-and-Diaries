# Resultados SonarCloud: Dice and Diaries

- **Proyecto:** `Serzc_Dice-and-Diaries`, rama `main`. Análisis del 28-11-2026 18:45 UTC.
- **Fuente:** API web de SonarCloud (`measures`, `issues`, `hotspots`), consultada el 28-11-2026.
- **Quality Gate:** sin gate asignado (`NONE`). Hay que asignar uno (p. ej. *Sonar way*) o declarar en el informe que se usan los umbrales propios de RNF-07.

## Lo incómodo primero
1. **SonarCloud dice 0 vulnerabilidades y Seguridad A. Es falso para este sistema.** Las pruebas dinámicas fallaron 6 de 6 verificaciones de seguridad: contraseñas en texto plano, sin RLS, notas y susurros legibles por cualquiera y comodín `%` en el código de invitación. El análisis estático no ve ninguno de esos defectos porque el problema está en la configuración de la base de datos y en dónde se aplican los permisos, no en un patrón de código. **Conclusión para el informe:** la nota A de Seguridad no sirve como evidencia de Seguridad; solo la evidencian las pruebas dinámicas.
2. **El análisis incluye archivos que no son código del sistema:**
   - `dice-and-diaries/coverage/` (reporte HTML generado por Vitest, que quedó versionado)
   - copias de migraciones en `QA/supabase-local/`
   - mocks y pruebas

   Eso infla las métricas globales (19 894 líneas, 38 bugs, 5.2 % de duplicación). Las cifras válidas son las de `dice-and-diaries/src` (abajo). **Acción:** agregar `coverage/` a `.gitignore` y configurar `sonar.exclusions=**/coverage/**,QA/**` y `sonar.tests=dice-and-diaries/tests`.
3. **Contradicción con el informe de accesibilidad.** El informe dice que todos los campos tienen `label` asociado (3.3.2 y 1.3.1 con nota 4). SonarCloud marca **38 `label` sin control asociado** (S6853), **7 elementos no interactivos con handler** (S6848) y **3 `autoFocus`** (S9379). Esto se suma a los hallazgos de axe (DEF-13, DEF-14).
4. **Reliability C** (`reliability_rating=3`), por 30 promesas sin manejar (S9383) en `src`. Si falla una llamada a Supabase, el error se pierde sin avisar al usuario (Fiabilidad, RNF-08).

## Métricas de `dice-and-diaries/src` (código del sistema)
| Métrica | Valor | Umbral RNF-07 | Resultado |
|---|---|---|---|
| Líneas de código (ncloc) | 14 826 en 132 archivos, 1 071 funciones | n/a | n/a |
| Bugs | 30 | n/a | Reliability **C** |
| Vulnerabilidades / hotspots | 0 / 0 | n/a | Seguridad A (ver punto 1) |
| Code smells | 74 | n/a | n/a |
| Deuda técnica (sqale_index) | 313 min (unas 5.2 h) | n/a | n/a |
| Razón de deuda técnica | 0.1 % | ≤ 5 % | **Aprobado** (rating A) |
| Duplicación | 0.9 % | ≤ 5 % | **Aprobado** |
| Complejidad ciclomática total | 2 179 (unos 2 por función en promedio) | ≤ 10 por función | No verificable por función con estos datos; ver abajo |
| Complejidad cognitiva total | 877 | n/a | n/a |
| ESLint (local, 27-11) | 113 problemas (111 errores) | 0 errores | **Rechazado** |

Global del proyecto completo (contaminado por `coverage/`, solo como referencia): 19 894 ncloc, 38 bugs, 75 smells, 333 min de deuda y 5.2 % de duplicación (el SQL de migraciones y sus copias aporta casi toda: `001_create_tables.sql` duplicado al 88 %).

## Dónde se concentra la complejidad
| Archivo | Ciclomática | Cognitiva | Lectura |
|---|---|---|---|
| `mock/db.js` | 346 | 112 | Toda la capa de datos en un archivo de 968 líneas. Es el punto de cambio más riesgoso y el candidato a la inspección formal |
| `pages/CreatureSheetPage.jsx` | 256 | 92 | Página de 774 líneas con lógica y UI mezcladas |
| `components/Campaigns/CampaignNotesPopup.jsx` | 46 | 41 | |
| `utils/characterDataAdapter.js` | 89 | 37 | Cubierto al 83 % por pruebas unitarias |
| `pages/ChatPage.jsx` | 61 | 34 | 6 bugs (promesas sin manejar) |
| `pages/CampaignNotesPage.jsx` | 61 | 33 | |
| `pages/CharacterSheetPage.jsx` | 57 | 33 | 4 bugs |

SonarCloud no reportó la regla de complejidad cognitiva por función (S3776). Para el umbral "≤ 10 por función" de RNF-07 hay que correr ESLint con la regla `complexity` y contar las funciones que lo pasan.

## Duplicación en `src`
| Archivo | Líneas duplicadas | Densidad |
|---|---|---|
| `components/CharacterSheet/InventoryList.jsx` | 29 | 35.4 % |
| `components/CharacterSheet/ActionListPanel.jsx` | 29 | 29.6 % |
| `pages/CampaignNotesPage.jsx` | 26 | 9.6 % |
| `components/Campaigns/CampaignNotesPopup.jsx` | 25 | 12.6 % |
| `components/Chat/NotesPopup.jsx` | 17 | 12.6 % |

Las tres vistas de notas repiten la misma lógica: la página completa, el popup de campaña y el popup del chat. Cualquier corrección de DEF-09 (visibilidad de notas) hay que hacerla en tres lugares.

## Issues por regla (113 abiertos en total; 107 en `src`, el resto en `coverage/` y `tests/`)
| Regla | Tipo | Cant. | Nombre | Ejemplo |
|---|---|---|---|---|
| javascript:S6853 | Smell (accesibilidad) | 38 | Label sin texto o sin control asociado | `pages/CampaignsPage.jsx:84`, `Campaigns/CampaignNotesPopup.jsx:107` |
| javascript:S9383 | Bug | 30 | Promesas sin manejar | `pages/CampaignNotesPage.jsx:156`, `Characters/CharacterCard.jsx:122` |
| javascript:S7773 | Smell | 24 | Usar `Number.parseInt` en vez de `parseInt` | `CharacterSheet/CombatInfoSection.jsx:102`, `mock/db.js:32` |
| javascript:S6848 | Smell (accesibilidad) | 7 | Elemento no interactivo con handler | `CharacterSheet/SpellsList.jsx:160`, `Characters/CharacterCard.jsx:141` |
| javascript:S9379 | Smell (accesibilidad) | 3 | `autoFocus` | `pages/ProfilePage.jsx:78`, `pages/CreatureSheetPage.jsx:308` |
| javascript:S8786 | Smell (seguridad/rendimiento) | 2 | Regex con backtracking no lineal (ReDoS) | `Login/LoginForm.jsx:34`, `tests/csv-reporter.js:14` |
| javascript:S6845 | Smell (accesibilidad) | 1 | `tabIndex` en elemento no interactivo | `Home/HomeCampaignCard.jsx:10` |
| Web:InputWithoutLabelCheck, Web:S5256, css:S4649 | Bug | 8 | Solo en `coverage/` (HTML generado) | Falsos positivos para el sistema; excluir |

## Interpretación (Mantenibilidad, ISO/IEC 25010:2023)
- **Modularidad: baja.** El 6.5 % de las líneas de `src` (`db.js`) concentra el 16 % de la complejidad ciclomática y todo el acceso a datos, sin capa de servicios. Ese archivo es el punto único de cambio y de falla.
- **Analizabilidad: media.** La densidad de comentarios es de 4.4 %. `db.js` vive en una carpeta llamada `mock/` aunque es el acceso real a la BD, lo que confunde a quien lee el código.
- **Reusabilidad: baja en notas.** Tres componentes con la misma lógica duplicada.
- **Modificabilidad:** la deuda medida es baja (0.1 %, unas 5 h). Pero SonarCloud solo mide deuda de patrones de código. La deuda de diseño grave no aparece: autenticación propia, permisos solo en el cliente y el campo `active` con dos significados (DEF-10).
- **Veredicto RNF-07:** duplicación y razón de deuda aprobadas; ESLint rechazado (111 errores). Complejidad por función pendiente de medir.

## Propuesta priorizada de pago de deuda
| Prioridad | Qué | Por qué primero | Esfuerzo estimado |
|---|---|---|---|
| 1 | Manejar las 30 promesas (S9383) con `try/catch` y mensaje `role="alert"` | Errores silenciosos, Reliability C | unas 2 h (estimación de SonarCloud por issue, por confirmar) |
| 2 | Corregir los 38 `label` (S6853), 7 handlers (S6848) y 3 `autoFocus` | Contradice la conformidad AA declarada | unas 2 h |
| 3 | Unificar la lógica de notas en un hook o componente | Duplicación que multiplica la corrección de DEF-09 | unas 3 h |
| 4 | Dividir `db.js` por dominio (auth, campañas, personajes, chat) | Modularidad; prerequisito para mover permisos al servidor | unas 4 h |
| 5 | Regex de `LoginForm.jsx:34` (ReDoS) | Bajo impacto, pero toca la entrada de datos | 15 min |
| 6 | `Number.parseInt` (S7773) y errores de ESLint | Cosmético | unas 1-2 h, en parte automático (`eslint --fix`) |

La deuda de seguridad (DEF-01, 02, 06, 08, 09) no está en esta tabla porque SonarCloud no la mide. Va antes que todo lo de arriba y se reporta en el registro de defectos.
