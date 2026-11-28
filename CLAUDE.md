# CLAUDE.md: Dice and Diaries + Proyecto QA (IC-6831)

Este repo tiene dos cosas:
1. **Dice and Diaries**, el sistema bajo prueba (SUT): app web para campañas de D&D 5e, hecha en Diseño de Software, I Semestre 2026 (Sergio Zúñiga, José Ignacio Madriz).
2. **El Proyecto Integrado de QA** (IC-6831, Prof. Alicia Salazar, II Semestre 2026), que audita esa app. **Entrega: 30-11-2026.** Equipo de 4 personas (integrantes 3 y 4 sin nombrar todavía).

## Reglas de trabajo
- **No modificar el SUT** (`dice-and-diaries/src`, `supabase/migrations`) para que pasen las pruebas. Los defectos se registran, no se corrigen.
- Pruebas de seguridad y de carga **solo contra Supabase local**, nunca contra el proyecto real ni contra Vercel.
- Datos de prueba sintéticos. No publicar llaves ni el contenido de `.env`.
- El resultado esperado se escribe **antes** de ejecutar. No inventar resultados.
- Redactar en español (CR), corto, con el vocabulario del curso (ISO/IEC 25010:2023, 25023, 29148, GQM).
- No hacer commit sin que el dueño lo pida.

---

## 1. El sistema: Dice and Diaries

### Qué hace
Una sola app para que un grupo de rol lleve fichas de personaje, chat en tiempo real con dados, notas compartidas, bestiario y calendario de disponibilidad.

| Perfil | Permisos |
|---|---|
| Visitante | Solo `/login` (registro e inicio de sesión) |
| Jugador | Sus personajes, unirse a campañas por código, notas, chat, planificador |
| Game Master (GM) | Lo anterior, más crear y administrar campañas, criaturas, ver todas las notas, iniciar o finalizar sesión, expulsar jugadores |

### Arquitectura
| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Vite 8, React Router 7, CSS global, componentes propios (sin librería) |
| Backend / BD | Supabase (PostgreSQL vía PostgREST). **No hay backend propio**: el navegador habla directo con la BD usando la anon key |
| Tiempo real | Supabase Realtime (`postgres_changes` INSERT sobre `Message`) |
| Archivos | Supabase Storage (buckets `character-images`, `campaign-images`) |
| Despliegue | Vercel (SPA, `vercel.json`), https://dice-and-diaries.vercel.app |

Hay tres puntos de riesgo en la arquitectura:
- **Autenticación propia, no Supabase Auth.** La tabla `User` tiene `passwordhash`, y la sesión es el objeto usuario guardado en `localStorage` (`dnd_session`).
- **Toda la lógica de permisos está en el cliente.** Las tablas no tienen RLS.
- **Todas las consultas viven en `src/mock/db.js`.** A pesar del nombre, es el acceso real a la BD.

### Estructura
```
Dice-and-Diaries/
├── dice-and-diaries/              # Frontend (Vite)
│   ├── src/
│   │   ├── pages/                 # Una página por ruta
│   │   ├── components/            # Campaigns, Characters, CharacterSheet, Chat, Creatures, common
│   │   ├── context/AuthContext.jsx  # Sesión en localStorage
│   │   ├── hooks/useFocusTrap.js
│   │   ├── lib/supabase.js        # Cliente Supabase (imprime URL y parte de la llave en consola)
│   │   ├── mock/db.js             # TODAS las consultas a Supabase
│   │   └── utils/                 # characterDataAdapter.js (formatos compactos), spellUtils.js, dataTransformers.js
│   ├── tests/                     # Pruebas (ver sección 3)
│   ├── playwright.config.js, vitest.config.js
│   └── .env / .env.example        # .env está versionado en git (defecto)
├── supabase/migrations/           # 001-005 + seed_demo.sql (SUT, no tocar)
├── documentation&prompting/       # Propuesta, diseño de BD, manual de usuario, informe de accesibilidad
├── figmaImages/
└── QA/                            # Proyecto del curso
    ├── Proyecto-Integrado-2026-II.pdf   # Enunciado
    └── supabase-local/            # Ambiente de pruebas propio (ver sección 2)
```

### Rutas
`/login`, `/` (inicio), `/campaigns`, `/campaigns/:id/chat`, `/campaigns/:id/notes`, `/campaigns/:id/players`, `/characters`, `/characters/:id`, `/creatures`, `/creatures/folder/:folderId`, `/creatures/:creatureId`, `/profile`, `/calendar` (planificador), `*` (404).

### Datos
Tablas principales: `User`, `Campaign`, `UserXCampaign` (rol `gm`/`player`), `Chat`, `Message` (tipos `text`, `dice_roll`, `whisper`, `ability_append`, `note_append`), `Note`, `Character`, `CharacterXCampaign`, `Creature`, `CreatureXCampaign`, carpetas de criaturas, disponibilidad. Las columnas se crean sin comillas, así que en la BD quedan en minúscula (`passwordhash`, `campaignid`).
El borrado es lógico (`active = false`). Las fichas usan formatos compactos en strings:
- `abilityScores`: 12 caracteres, 2 por característica
- `saveProficiencies`: 6 caracteres
- `skillProficiencies`: 18 caracteres (0/1/2)
- `spellSlots`: 18 caracteres, 2 por nivel (máximo y actual de 1 dígito cada uno)

Detalle en `documentation&prompting/disenoBD.md` y en el README.

### Requisitos
La documentación original **no tiene RF/RNF numerados**. Los RNF de accesibilidad salen del *Informe de Evaluación de Accesibilidad* (mayo 2026). El resto se reconstruyó a partir de la app, `USER_MANUAL.md` y `db.js`. La revisión 29148 debe declarar esto.

#### Funcionales (reconstruidos)
| ID | Requisito | Responsable |
|---|---|---|
| RF-01 | Registrar cuenta con usuario, correo y contraseña; rechazar usuario existente | Sergio |
| RF-02 | Iniciar sesión con usuario y contraseña; rechazar credenciales inválidas; la sesión persiste al recargar | Sergio |
| RF-03 | Redirigir a `/login` al acceder a una ruta privada sin sesión | Sergio |
| RF-04 | Editar nombre visible, correo y biografía del perfil | Sergio |
| RF-05 | El GM crea una campaña; se generan código de invitación y chat | José Ignacio |
| RF-06 | Unirse a una campaña con código válido; rechazar código inexistente | José Ignacio |
| RF-07 | Solo el GM edita, elimina (lógico), inicia o finaliza la sesión de su campaña y expulsa miembros | José Ignacio |
| RF-08 | Crear personaje con valores por defecto y vincularlo a una campaña | Andrey Jimenez |
| RF-09 | Características limitadas a 1-30; modificadores, salvaciones, habilidades y bono de competencia calculados | Andrey Jimenez |
| RF-10 | Descanso corto y largo restauran PG y dados de golpe; equipar objetos afecta la CA | Andrey Jimenez |
| RF-11 | Notas: el GM ve todas, el jugador ve públicas y propias; solo autor o GM editan o eliminan | José Ignacio |
| RF-12 | El GM crea, edita y elimina (lógico) criaturas y las organiza en carpetas anidadas | Andrey Jimenez |
| RF-13 | El chat entrega mensajes en tiempo real a los miembros de la campaña | Adrian Barquero |
| RF-14 | Tirada de dados: d4-d100, cantidad 1-20, ventaja o desventaja (el manual habla de notación `2d6+5`, pero la app usa botones; el manual está desactualizado) | Adrian Barquero |
| RF-15 | Un susurro solo lo ven emisor y destinatario | Adrian Barquero |
| RF-16 | El planificador guarda la disponibilidad por usuario, fecha y franja, y muestra un mapa de calor con el conteo | Adrian Barquero |

#### No funcionales
| ID | 25010 | Requisito | Fuente | Responsable |
|---|---|---|---|---|
| RNF-01 | Seguridad | Las contraseñas no se guardan en texto plano | Reconstruido | Sergio |
| RNF-02 | Seguridad | Nadie lee ni modifica datos de campañas ajenas, ni siquiera por la API | Reconstruido | Sergio |
| RNF-03 | Seguridad | Los textos de usuario no ejecutan scripts (XSS) | Reconstruido | Sergio |
| RNF-04 | Capacidad de interacción | Conformidad WCAG 2.2 AA (detalle abajo) | Informe de accesibilidad | Integrante 3 |
| RNF-05 | Eficiencia | Mensaje de chat en menos de 1 s (p95) con 20 usuarios | Reconstruido | Integrante 4 |
| RNF-06 | Eficiencia | `/campaigns` en menos de 2 s (p95) con 50 usuarios | Reconstruido | Integrante 4 |
| RNF-07 | Mantenibilidad | 0 errores de ESLint, duplicación menor o igual a 5 %, complejidad ciclomática por función menor o igual a 10 | Reconstruido | José Ignacio |
| RNF-08 | Fiabilidad | El chat se reconecta a Realtime sin perder mensajes | Reconstruido | Integrante 4 |

**RNF-04 en detalle (del informe de accesibilidad).** El informe declara 3.85/4 de conformidad AA, evaluada con NVDA 2024.1 + Chrome y revisión de código sobre producción. Estos son los criterios que el informe dice cumplir y que se pueden verificar:
- **1.1.1** alt en todas las imágenes; las decorativas llevan `alt=""` y `role="presentation"`; el campo *Apariencia* del personaje se usa como alt del retrato
- **1.3.1** semántica: `article`/`list`/`dl`/`fieldset`, y `label` asociado a cada input
- **1.4.1** el color no es el único medio (susurros llevan "[Susurro]")
- **1.4.3** contraste de al menos 4.5:1 (texto sobre imágenes con `-webkit-text-stroke`)
- **1.4.11** contraste de componentes de al menos 3:1
- **2.1.1** todo operable por teclado, `useFocusTrap`, Escape cierra los popups, flechas en tabs y chat
- **2.4.3** el foco vuelve al disparador al cerrar un popup
- **2.4.7** foco visible
- **2.5.3** la etiqueta visible está incluida en el nombre accesible
- **3.1.1** `lang="es"`
- **3.1.2** `<abbr lang="en">STR</abbr>`
- **3.3.1** errores en texto con `role="alert"`
- **4.1.2** nombre, rol y valor ARIA
- **4.1.3** mensajes de estado con `aria-live`; el chat usa `role="log"`

Debilidades que el propio informe reconoce:
- 1.3.5: no hay `autocomplete`
- 1.4.10: la ficha de criatura a 320 px
- 2.4.2: el `<title>` no cambia por ruta
- 2.5.8: los chips ✕ miden unos 20x20 px

**Contradicción ya encontrada:** axe reporta `color-contrast` en el login (1.4.3) y `label-content-name-mismatch` en campañas y personajes (2.5.3). El informe les puso 4 a ambos.

---

## 2. Ambiente

```sh
cd dice-and-diaries && npm install && npx playwright install chromium

# Supabase local (requiere Docker). Desde la raíz del repo:
npx supabase start --workdir QA/supabase-local -x studio,imgproxy,inbucket,edge-runtime,logflare,vector,supavisor
npx supabase status --workdir QA/supabase-local   # muestra API_URL y ANON_KEY (llaves demo locales)
npx supabase stop  --workdir QA/supabase-local
```
- `QA/supabase-local/` existe porque **las migraciones originales no instalan desde cero**: `003_seed_data.sql` usa columnas con comillas (`"displayName"`) que no existen, dos archivos comparten la versión `003` y `seed_demo.sql` no sigue el patrón del CLI. La carpeta tiene copias de 001, 002, 003_appearance, 004 y 005 con nombres de timestamp y sin seed.
- La app local contra esa BD: `VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_KEY=<ANON_KEY> npm run dev`.

### Comandos de prueba (en `dice-and-diaries/`)
| Comando | Qué corre |
|---|---|
| `npm test` | Unitarias con cobertura + E2E (comando único) |
| `npm run test:unit` | Vitest, `tests/unit/`, cobertura de `src/utils` en `coverage/` |
| `npm run test:e2e` | Playwright: `tests/requirements.spec.js` (15) + `tests/a11y.spec.js` (3) contra un stub PostgREST en memoria (`tests/fixtures.js`). Reportes en `test-results/` (JSON + CSV) |
| `SUPABASE_LOCAL_URL=http://127.0.0.1:54321 SUPABASE_LOCAL_KEY=<ANON_KEY> npm run test:integration` | `tests/integration/` contra la BD local (se salta si la URL no es local) |
| `docker run --rm -i grafana/k6 run -e BASE=http://host.docker.internal:54321 -e KEY=<ANON_KEY> - < tests/perf/chat-load.js` | Carga (k6 no está instalado; se usa Docker). También `campaigns-load.js` |
| `npm run lint` / `npm audit` | Evidencia estática |

---

## 3. Cómo trabajar en el Proyecto QA

Este archivo es **estático**: describe el sistema y el ambiente, y no se edita para registrar avances. El estado del proyecto vive en **`QA_PROJECT.md`**: qué pide el enunciado, qué está hecho, defectos, qué falta y la bitácora.

Cada sesión de trabajo en el proyecto QA:
1. **Al empezar**, leer `QA_PROJECT.md` completo y retomar desde la sección **Falta**. No repetir lo que ya está en **Hecho**.
2. **Mientras se trabaja**, al terminar cada paso:
   - Mover lo terminado de **Falta** a **Hecho**, con su resultado real (aprobadas/fallidas, cifras, archivo).
   - Agregar o actualizar los defectos en **Defectos** con el siguiente ID libre (`DEF-NN`). Nunca renumerar.
   - Actualizar la fecha del encabezado `## Estado al DD-MM-YYYY`.
3. **Registrar en la Bitácora** (sección final de `QA_PROJECT.md`), una línea por acción, la más reciente arriba, en frases cortas:
   `- DD-MM-YYYY · <agente o persona> · <qué se hizo>`
   Cuando haya algo que el equipo deba saber (una contradicción entre la documentación y los resultados, un supuesto, una limitación de una prueba, un riesgo, algo que se dejó sin verificar), agregar otra línea con el prefijo **Ojo:**. Ejemplo: *"Ojo: el informe de accesibilidad da 4/4 a 1.4.3, pero axe falla en ese criterio."*
4. **Registrar antes de que se acabe el contexto.** Escribir en la bitácora después de cada paso, no al final, para que otro agente pueda continuar si la sesión se corta.
5. Si cambia algo de este archivo (un comando, la estructura, un requisito), proponer el cambio al dueño en la bitácora en vez de editar `CLAUDE.md`.
