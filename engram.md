```markdown
# Engram MCP — Plugin "Plug and Play" para Windows

Guía para empaquetar el servidor MCP de Engram dentro del plugin, de modo que
cualquier desarrollador que instale el plugin tenga memoria persistente lista
para usar, sin instalaciones adicionales.

---

## 1. Cómo funciona

- Engram es **un único binario de Go** autocontenido — sin Go, Node, Python ni
  Docker en la máquina del dev.
- El servidor MCP corre por **stdio bajo demanda**: el agente lanza el `.exe`
  solo cuando invoca una tool `mem_*` y el proceso muere al cerrar la sesión.
  No hay servicio, daemon ni proceso residente.
- La memoria es **local-first**: cada dev tiene su propia SQLite en
  `C:\Users\<usuario>\.engram\engram.db`, creada automáticamente en el primer uso.

---

## 2. Estructura del plugin

```
mi-plugin/
├── bin/
│   └── engram-windows-amd64.exe   ← binario del release de GitHub
├── mcp.json
└── README.md
```

Descargar `engram-windows-amd64.exe` desde GitHub Releases del repo
`Gentleman-Programming/engram` y colocarlo en `bin/`.

---

## 3. Configuración MCP (`mcp.json`)

```json
{
  "mcpServers": {
    "engram": {
      "command": "${PLUGIN_DIR}/bin/engram-windows-amd64.exe",
      "args": ["mcp", "--tools=agent"],
      "lifecycle": "lazy",
      "directTools": false
    }
  }
}
```

- `--tools=agent` expone las 23 tools del perfil agente (las mismas que usa el
  plugin oficial).
- `lifecycle: lazy` → el proceso arranca solo cuando el agente invoca una tool.
- Si el host del plugin **no expande `${PLUGIN_DIR}`**, usar un wrapper que
  resuelva `ENGRAM_BIN` con fallback a `engram` en `PATH` (patrón del template
  oficial `plugin/pi/mcp-template.json`).

---

## 4. Requisitos para los desarrolladores

| Requisito | Detalle |
|---|---|
| SO | Windows 10/11 **x64** |
| Permisos | Escritura en el home (`~/.engram/`) |
| SmartScreen | El `.exe` no está firmado → "Run anyway" la primera vez |
| Instalación | **Ninguna** — el plugin lo trae todo |

No requiere `engram setup`, ni Go, ni servidor, ni variables de entorno
obligatorias.

---

## 5. Checklist de empaquetado

- [ ] `bin/engram-windows-amd64.exe` incluido en el plugin
- [ ] `mcp.json` apuntando al `.exe` con `mcp --tools=agent`
- [ ] README del plugin: requisitos y aviso SmartScreen
- [ ] Prueba en máquina limpia: instalar plugin → el agente ve las tools
      `mem_*` → la memoria persiste entre sesiones en `~/.engram/engram.db`

---

## 6. Limitaciones conocidas

- **Sin hooks del plugin oficial**: no hay session tracking, auto-import ni
  compaction recovery — solo las tools MCP.
- **Versión congelada**: actualizar Engram = reemplazar el `.exe` y republicar
  el plugin.
- **Solo Windows x64**: para otras plataformas habría que añadir binarios y un
  launcher multi-OS.
- **Memoria local por dev**: cada máquina tiene su propia DB; la sincronización
  entre desarrolladores se configura aparte (Git sync).
```

Guárdalo como `ENGRAM-SETUP.md` en la raíz del plugin. Queda solo lo necesario para el MCP plug and play — la parte de sync entre devs la documentas por separado cuando la implementes.