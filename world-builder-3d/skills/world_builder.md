---
name: Build a full 3D world with character
description: Combined pipeline using MapAnything, Hunyuan3D, Poly Haven, Blender MCP/Blender Forge and UniRig to build a complete 3D world with a rigged character. Use when the user asks to make a full 3D world, duniya, environment with character.
---

# 3D World Builder - combined pipeline

Goal: one prompt -> terrain/world, buildings/props, sky/textures, hero character, rig + animation, render/preview. On this Android device Blender 5.2 and Blender Forge v8 are already installed; Blender Forge generation tools (blender_scene world/scatter/terrain, blender_scene character, blender_game rig, blender_core model/import/render) are the on-device engine. The five upstream repos are stages 1-5 below.

## Stage map (5 repos)
1. **MapAnything** (facebookresearch/map-anything) - photos/video -> metric 3D layout. On phone: if user set a mapanything endpoint (wb_set_endpoint) call it via wb_external_call; else use Blender Forge photogram (multi-view PNG) + scatter as the scene-layout fallback. Never claim metric reconstruction without a real result.
2. **Hunyuan3D** (Tencent-Hunyuan/Hunyuan3D-2) - image/text -> textured GLB. Too heavy for phone RAM (~7 GB). If a hunyuan3d endpoint is saved, use wb_external_call with the user-approved input; else generate/import the asset with Blender Forge model/import tools.
3. **Poly Haven** - wb_polyhaven_search (hdris/textures/models) then wb_polyhaven_download. Use the HDRI for sky/lighting and textures in materials. Public API, no key.
4. **Blender MCP / Blender Forge** (ahujasid/mcp-for-blender upstream; on device: Blender Forge + Blender 5.2, X11 XFCE desktop available) - build world with blender_scene world/scatter/terrainpro, architecture/building, then compose. wb_bridge_job queues a job for the live Blender GUI bridge when it is open.
5. **UniRig** (VAST-AI-Research/UniRig) - auto skeleton for any mesh. If a unirig endpoint is saved, use it; else Blender Forge rig (blender_game rig: humanoid/quadruped/generic, skins + idle/walk/run/wave/jump clips) on the character.

## Workflow
1. wb_status - confirm Blender Forge present and which external endpoints are saved.
2. wb_new_project(name, theme, character_prompt, style) - creates ~/worldbuilder/<name>/project.json. Ask the user for theme + character if missing; do not invent their story details.
3. Poly Haven: wb_polyhaven_search for the sky/textures of the theme, download the chosen HDRI (and a texture if needed).
4. World: Blender Forge blender_scene world (theme/size/buildings/trees) and/or scatter (preset matching theme). Keep counts phone-friendly.
5. Character: blender_core model or blender_scene character (pose/expression/outfit), painted with a material preset.
6. Rig: blender_game rig on the character (clips idle,walk,run,wave,jump) or the UniRig endpoint if configured.
7. Compose + render: scene_composer/world merge if needed, then blender_core render (hero PNG + turntable GIF) and preview.html. Report the exact output folder and files.
8. Offer the share ZIP (blender_studio share / game_ready) as the final deliverable.

## Honest limits
- Hunyuan3D, UniRig and MapAnything original models do NOT run locally on this phone (RAM/ARM64). This plugin calls them only through endpoints the user saves with wb_set_endpoint; otherwise the Blender Forge fallbacks above are used and must be described as fallbacks.
- The live Blender GUI bridge (wb_bridge_job) only acts while Blender is open on the X11 desktop with the Bridge add-on; headless Blender Forge generation works without it.
- Verify every claimed file exists (tool result path / wb_status / list) before telling the user it was created.