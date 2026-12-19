
function err(e){ return {isError:true, content:[{type:'text', text:String(e && e.message || e)}]}; }
function slug(s){ return String(s||'world').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60) || 'world'; }
async function statSafe(p){ try { return await chrome.antigem.stat({path:p}); } catch(e){ return null; } }
function collectUrls(node, out, depth){
  if(depth > 8 || !node || typeof node !== 'object') return;
  for(const k of Object.keys(node)){
    const v = node[k];
    if(typeof v === 'string' && /^https?:\/\//.test(v)) out.push({key:k, url:v});
    else if(v && typeof v === 'object') collectUrls(v, out, depth+1);
  }
}
async function handle(tool, args){
  args = args || {};
  if(tool === 'wb_status'){
    const [forge, bridgeQ, wbRoot, store] = await Promise.all([
      statSafe('~/extensions/blender-forge/manifest.json'),
      statSafe('~/blender-forge/.forge-bridge'),
      statSafe('~/worldbuilder'),
      chrome.storage.local.get('endpoints')
    ]);
    return {
      blender_forge_installed: !!forge,
      blender_forge_path: forge ? forge.path : null,
      bridge_folder_exists: !!bridgeQ,
      bridge_note: bridgeQ ? 'Blender Bridge queue folder exists. Jobs run only while Blender GUI (X11 desktop) with Bridge add-on is open.' : 'No bridge folder yet. Generation still works headless via Blender Forge tools; bridge job will create the queue folder.',
      worldbuilder_folder_exists: !!wbRoot,
      external_endpoints_saved: Object.keys((store && store.endpoints) || {}),
      stages: {
        mapanything: 'facebookresearch/map-anything - external endpoint or Blender Forge photogram fallback',
        hunyuan3d: 'Tencent-Hunyuan/Hunyuan3D-2 - external endpoint or Blender Forge model fallback',
        polyhaven: 'direct public API in this plugin (search/download tools)',
        blender: 'Blender 5.2 + Blender Forge on device; ahujasid/mcp-for-blender if you run it on a desktop/PC',
        unirig: 'VAST-AI-Research/UniRig - external endpoint or Blender Forge auto-rig fallback'
      }
    };
  }
  if(tool === 'wb_new_project'){
    if(!args.name || !args.theme || !args.character_prompt) throw new Error('name, theme and character_prompt are required.');
    const dir = '~/worldbuilder/' + slug(args.name);
    const project = {
      name: args.name, theme: args.theme, character_prompt: args.character_prompt,
      style: args.style || 'lowpoly', created: new Date().toISOString(),
      pipeline: [
        {stage:1, tool:'MapAnything', role:'Photo/video to metric 3D scene layout (pointmaps/depth). Fallback on phone: Blender Forge photogram + scatter.', repo:'https://github.com/facebookresearch/map-anything'},
        {stage:2, tool:'Hunyuan3D', role:'Image/text to textured 3D asset GLB. Fallback on phone: Blender Forge model/import. Repo: https://github.com/Tencent-Hunyuan/Hunyuan3D-2'},
        {stage:3, tool:'Poly Haven', role:'HDRI sky, PBR textures and model assets via wb_polyhaven_search/download. Repo/API: https://polyhaven.com'},
        {stage:4, tool:'Blender MCP / Blender Forge', role:'World + terrain + scatter + architecture + lighting in Blender 5.2 (desktop X11 or headless). Repo: https://github.com/ahujasid/mcp-for-blender'},
        {stage:5, tool:'UniRig', role:'Auto skeleton rig + skin weights for the character. Fallback: Blender Forge rig (humanoid/quadruped, idle/walk/run clips). Repo: https://github.com/VAST-AI-Research/UniRig'},
        {stage:6, tool:'Compose + render', role:'Scene composer/world merge, hero render, turntable/preview.html, share ZIP.'}
      ],
      next_steps: '1) wb_polyhaven_search for sky/textures. 2) Build world+character with Blender Forge tools. 3) Rig character. 4) Optional: wb_set_endpoint + wb_external_call for Hunyuan3D/UniRig/MapAnything servers you run.'
    };
    await chrome.antigem.writeFile({path: dir + '/project.json', data: JSON.stringify(project, null, 2)});
    const store = await chrome.storage.local.get('projects'); const projects = (store && store.projects) || {};
    projects[args.name] = dir; await chrome.storage.local.set({projects: projects});
    return {success:true, project_file: dir + '/project.json', project: project};
  }
  if(tool === 'wb_polyhaven_search'){
    const type = args.type || 'hdris';
    if(['hdris','textures','models'].indexOf(type) < 0) throw new Error('type must be hdris, textures or models.');
    const limit = Math.min(Math.max(parseInt(args.limit || 15, 10) || 15, 1), 50);
    const res = await fetch('https://api.polyhaven.com/assets?t=' + type);
    if(!res.ok) throw new Error('Poly Haven API failed: HTTP ' + res.status);
    const data = await res.json();
    const q = String(args.query || '').toLowerCase();
    const out = [];
    for(const id of Object.keys(data)){
      const a = data[id];
      const hay = (id + ' ' + (a.name || '') + ' ' + ((a.categories || []).join(' '))).toLowerCase();
      if(q && hay.indexOf(q) < 0) continue;
      out.push({id:id, name:a.name, type:a.type, categories:a.categories || [], downloads:a.download_count});
      if(out.length >= limit) break;
    }
    return {type:type, query:args.query || '', count:out.length, assets:out, note:'Download one with wb_polyhaven_download using its id.'};
  }
  if(tool === 'wb_polyhaven_download'){
    if(!args.asset_id) throw new Error('asset_id is required. Search first with wb_polyhaven_search.');
    const res = await fetch('https://api.polyhaven.com/files/' + encodeURIComponent(args.asset_id));
    if(!res.ok) throw new Error('Poly Haven files API failed: HTTP ' + res.status);
    const data = await res.json();
    const urls = []; collectUrls(data, urls, 0);
    const kind = args.kind || 'hdri';
    const exts = kind === 'hdri' ? ['.hdr','.exr'] : ['.png','.jpg','.jpeg','.webp'];
    let pick = null;
    for(const e of exts){ pick = urls.find(u => u.url.toLowerCase().split('?')[0].endsWith(e)); if(pick) break; }
    if(!pick && urls.length) pick = urls[0];
    if(!pick) throw new Error('No downloadable file found for this asset. Try the other kind (hdri/texture).');
    const fname = pick.url.split('/').pop().split('?')[0] || (args.asset_id + '.hdr');
    const dest = '~/worldbuilder/assets/' + args.asset_id + '/' + fname;
    const done = await chrome.antigem.download({url: pick.url, path: dest});
    return {success:true, asset_id:args.asset_id, kind:kind, downloaded_to:done.path, source_url:pick.url};
  }
  if(tool === 'wb_bridge_job'){
    if(!args.prompt) throw new Error('prompt is required.');
    const id = 'wb-' + Date.now();
    const job = {id:id, action: args.job_action || 'build', prompt: args.prompt, width: args.width || 1080, height: args.height || 1080, created: new Date().toISOString(), from:'world-builder-3d'};
    const path = '~/blender-forge/.forge-bridge/queue/' + id + '.job.json';
    await chrome.antigem.writeFile({path:path, data: JSON.stringify(job, null, 2)});
    return {success:true, job_id:id, queue_file:path, note:'Runs only if Blender GUI with Blender Forge Bridge add-on is open on the X11 desktop. Otherwise use Blender Forge generation tools directly.'};
  }
  if(tool === 'wb_set_endpoint'){
    const services = ['hunyuan3d','unirig','mapanything','blender_mcp'];
    if(services.indexOf(args.service) < 0) throw new Error('service must be one of: ' + services.join(', '));
    let u; try { u = new URL(args.url); } catch(e){ throw new Error('url is not valid.'); }
    if(u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('url must be http(s).');
    const store = await chrome.storage.local.get('endpoints'); const endpoints = (store && store.endpoints) || {};
    endpoints[args.service] = String(args.url).replace(/\/+$/,'');
    await chrome.storage.local.set({endpoints:endpoints});
    return {success:true, service:args.service, endpoint:endpoints[args.service], note:'Stored only on this device. Hunyuan3D/UniRig/MapAnything models are too heavy for this phone RAM; point this at a PC/cloud server you control.'};
  }
  if(tool === 'wb_external_call'){
    const store = await chrome.storage.local.get('endpoints'); const base = store && store.endpoints && store.endpoints[args.service];
    if(!base) throw new Error('No endpoint saved for ' + args.service + '. Call wb_set_endpoint first.');
    const path = args.path ? (String(args.path).startsWith('/') ? String(args.path) : '/' + args.path) : '';
    const res = await fetch(base + path, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(args.body || {})});
    const text = await res.text();
    return {service:args.service, url:base + path, status:res.status, ok:res.ok, response:text.slice(0,8000)};
  }
  if(tool === 'wb_list_projects'){
    let files = [];
    try { files = await chrome.antigem.listFiles({path:'~/worldbuilder', recursive:false, limit:100}); } catch(e){ return {projects:[], note:'No ~/worldbuilder folder yet. Create one with wb_new_project.'}; }
    return {projects: files.filter(f => f.isDirectory).map(f => ({name:f.name, path:f.path}))};
  }
  throw new Error('Unknown tool: ' + tool);
}
chrome.runtime.onMessage.addListener(function(message, sender, sendResponse){
  if(!message || message.type !== 'mcp_tool_call') return;
  handle(message.tool, message.args || {}).then(sendResponse, function(e){ sendResponse(err(e)); });
  return true;
});
