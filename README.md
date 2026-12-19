# 3D World Builder — AntiGem Plugin Repository

Add this repository in **AntiGem → Settings → Custom AntiGem Plugins → Repositories**:

```
narayangoswami51353-cloud/antigem-world-builder
```

Then open the **Installed** tab / enable **3D World Builder** and add its MCP connection
(Settings → MCP Servers → Custom AntiGem Plugin MCP → choose 3D World Builder).

## The 5-stage pipeline

| Stage | Repo / source | Role | On Android |
|---|---|---|---|
| 1. MapAnything | facebookresearch/map-anything | Photos/video → metric 3D layout | Your saved endpoint, else Blender Forge photogram/scatter fallback |
| 2. Hunyuan3D | Tencent-Hunyuan/Hunyuan3D-2 | Image/text → textured 3D asset | Your saved endpoint, else Blender Forge model/import |
| 3. Poly Haven | polyhaven.com (public API) | HDRI sky, PBR textures, models | **Direct** — `wb_polyhaven_search` / `wb_polyhaven_download`, no key |
| 4. Blender MCP | ahujasid/mcp-for-blender | World building in Blender | Blender 5.2 + Blender Forge on device (world/scatter/character); `wb_bridge_job` for the live GUI |
| 5. UniRig | VAST-AI-Research/UniRig | Auto skeleton rig for characters | Your saved endpoint, else Blender Forge auto-rig (idle/walk/run/wave/jump) |

Hunyuan3D, UniRig and MapAnything's original models are too heavy for a phone
(~7 GB RAM, ARM64) — this plugin calls them only through server URLs **you** save
with `wb_set_endpoint` (a PC on your network, cloud GPU, or hosted server).
Everything else runs on-device through Blender Forge.

## Tools

- `wb_status` — what's installed / which endpoints are saved
- `wb_new_project` — create `~/worldbuilder/<name>/project.json` + pipeline plan
- `wb_polyhaven_search` / `wb_polyhaven_download` — Poly Haven assets
- `wb_bridge_job` — queue a job for live Blender GUI (Bridge add-on)
- `wb_set_endpoint` / `wb_external_call` — your Hunyuan3D / UniRig / MapAnything / Blender-MCP servers
- `wb_list_projects`

Plus the `world_builder` skill: step-by-step workflow (world → character → rig → render).
