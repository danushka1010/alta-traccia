// Tre Cime — daylight, aerial perspective and two independent wind layers.
// The bundled 4k lookup stores optical thickness, integrated sun visibility
// and high cirrus, not a background photograph. Its lower layer was baked by
// marching a procedural cumulus field and six light samples per dense step.
// Scattering, weather, parallax and lighting are evaluated at runtime.

const skyVertex = /* glsl */`
  varying vec3 skyRay;
  void main() {
    skyRay = position;
    // No camera translation: works for both the hiker and the mirror camera.
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = clip.xyww;
  }
`;

const skyFragment = /* glsl */`
  varying vec3 skyRay;
  uniform sampler2D uAlto;
  uniform vec3 uSun, uCloudEye;
  uniform vec2 uWeather, uWind;
  uniform float uLoaded;

  // Explicit periodic derivatives keep a one-pixel seam from appearing at south.
  vec3 strata(vec3 v) {
    v = normalize(v);
    vec2 uv = vec2(atan(v.x, -v.z) * 0.159154943 + 0.5,
                   asin(clamp(v.y, 0.0, 1.0)) * 0.636619772);
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= floor(dx.x + 0.5);
    dy.x -= floor(dy.x + 0.5);
    return textureGrad(uAlto, uv, dx, dy).rgb * uLoaded;
  }

  void main() {
    vec3 ray = normalize(skyRay);
    float h = max(0.0, ray.y);
    float mu = clamp(dot(ray,uSun),-1.0,1.0);
    float angle = length(ray-uSun); // chord length ~= angular radius near disc
    float warm = uWeather.x, grey = uWeather.y;
    float rim = exp(-h * 8.6);
    float air = exp(-h * 3.1);
    float mie = 1.0 / (1.07 - mu);
    float east = max(mu,0.0);
    float glow = east * east * east;

    // Separate aerosol, molecular and near-sun components in linear radiance.
    vec3 day = vec3(0.020,0.124,0.474) +
        air * vec3(0.103,0.228,0.469) +
        rim * vec3(0.494,0.508,0.409) +
        (mu*mu)*vec3(0.024,0.048,0.068) +
        mie * vec3(0.044,0.050,0.046);
    vec3 evening = vec3(0.084,0.136,0.306) +
        air * vec3(0.207,0.193,0.211) +
        rim * vec3(0.495,0.311,0.113) +
        glow * vec3(0.74,0.262,0.030) +
        mie * vec3(0.091,0.043,0.006);
    vec3 space = mix(day,evening,warm);
    vec3 light = mix(vec3(1.00,0.94,0.77),vec3(1.0,0.54,0.21),warm);
    float disc = 1.0 - smoothstep(0.0040,0.0056,angle);
    space += light * (disc * 16.0 + 2.4 * exp(-angle*29.0) + 0.47 * exp(-angle*7.3));

    vec3 lower = ray + h * (uCloudEye + vec3(uWind.x,0.0,uWind.y));
    vec3 upper = ray + h * (0.48 * uCloudEye + vec3(1.40*uWind.x,0.0,0.64*uWind.y));
    vec2 cu = strata(lower).rg;
    float cirrus = strata(upper).b;
    vec3 veil = mix(vec3(1.50,1.59,1.65), vec3(1.78,0.98,0.71),warm);
    space = mix(space, veil + light*glow, cirrus * (0.128 + 0.048*warm));
    vec3 shadow = mix(vec3(0.31,0.40,0.565),vec3(0.29,0.233,0.240),warm);
    vec3 white = mix(vec3(1.34,1.32,1.24),vec3(1.46,0.832,0.418),warm);
    vec3 cumulus = shadow * cu.r + white * cu.g;
    cumulus += light * ((1.0-cu.r) * cu.r * glow*1.9 + cu.g*glow*0.27);
    float clarity = mix(0.9,0.78,warm) * smoothstep(0.04,0.32,h);
    vec3 sky = space*(1.0-clarity*cu.r) + cumulus*clarity;

    if (grey > 0.0001) {
      vec3 layer = strata(vec3(upper.z, upper.y*1.24, -upper.x));
      float structure = 0.20*cirrus + 0.22*layer.b + 0.15*layer.r + 0.17*cu.r - 0.11*cu.g;
      vec3 covered = vec3(0.315,0.370,0.445)*(1.0-structure) +
          rim*vec3(0.18,0.19,0.21) + vec3(0.23,0.215,0.185)*glow;
      sky = mix(sky,covered,grey);
    }
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Sub-LSB dithering prevents banding on an ordinary 8-bit desktop display.
    float dither = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    gl_FragColor.rgb += (dither-0.5) / 255.0;
  }
`;

// This replaces only Three's fog step on opted-in materials. Keep terrain
// texturing callbacks intact, and keep all other scenes/shader chunks untouched.
const aerial = /* glsl */`
  #if defined(USE_FOG) && defined(FOG_EXP2)
    float alRange = length(vAlpineRay);
    float alDepth = max(alRange-18.0,0.0) * fogDensity;
    float alSky = max(0.0, dot(vAlpineRay, uAlpineSun) / max(0.01,alRange));
    float alFacing = alSky*alSky*alSky;
    float alStratum = exp(clamp(-vAlpineRay.y*0.00027, -0.41,0.46));
    float alBacklight = alFacing * (1.0-uAlpineWeather.y);
    float alOptical = alDepth * (0.45+0.60*alDepth) * alStratum *
                      (1.0 + alBacklight * (0.33 + 0.83*uAlpineWeather.x));
    vec3 alFog = mix(fogColor, mix(vec3(0.99,0.97,0.93),vec3(1.0,0.79,0.53),uAlpineWeather.x),
                     alBacklight * 0.86);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, alFog, 1.0-exp(-alOptical));
  #else
    #include <fog_fragment>
  #endif
`;

export function createSky(THREE, scene, renderer) {
  const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
  const dayDir = vec(-0.64,0.59,0.49).normalize();
  const sunsetDir = vec(-0.876,0.235,0.420).normalize();
  const direction = dayDir.clone(), weather = new THREE.Vector2(), goal = weather.clone();
  const sun = new THREE.DirectionalLight(0xfff1df,2.95);
  const bounce = new THREE.HemisphereLight(0xd6eaff,0xd3ba9c,1.5);
  const fog = new THREE.FogExp2(0xc4d6e6,0.000164);
  const previousFog = scene.fog;
  scene.fog = fog;
  scene.add(bounce,sun,sun.target);
  sun.name = 'Sole / Dolomiti';
  bounce.name = 'Luce diffusa';
  sun.castShadow = true; // renderer.shadowMap.enabled is owned by the quality switch
  const mapSize = Math.min(2048,renderer?.capabilities?.maxTextureSize || 2048);
  const span = 66, texel = span / mapSize;
  sun.shadow.mapSize.set(mapSize,mapSize);
  Object.assign(sun.shadow.camera,{
    left:-span/2,right:span/2,top:span/2,bottom:-span/2,near:0.5,far:264
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.000045;
  sun.shadow.normalBias = 0.032;
  sun.shadow.radius = 1.8;

  const empty = new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);
  empty.needsUpdate = true;
  const cloudEye = vec(), wind = new THREE.Vector2();
  const uniforms = {
    uSun:{value:direction}, uWeather:{value:weather}, uCloudEye:{value:cloudEye},
    uWind:{value:wind}, uAlto:{value:empty}, uLoaded:{value:0}
  };
  const vault = new THREE.Mesh(
    new THREE.BoxGeometry(2,2,2),
    new THREE.ShaderMaterial({
      uniforms, vertexShader:skyVertex, fragmentShader:skyFragment,
      side:THREE.BackSide, fog:false, depthWrite:false, depthTest:true,
      depthFunc:THREE.LessEqualDepth, toneMapped:true
    })
  );
  vault.name = 'Volta celeste';
  vault.renderOrder = 9990;
  vault.frustumCulled = false;
  scene.add(vault);

  // Start rendering even if the data sheet has not arrived yet.
  let disposed = false, elapsed = 0, loaded = false;
  if (typeof document !== 'undefined') {
    const path = new URL('./alto.webp',import.meta.url);
    new THREE.TextureLoader().load(path.href,texture=>{
      if (disposed) { texture.dispose(); return; }
      texture.colorSpace = THREE.NoColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      uniforms.uAlto.value = texture;
      loaded = true;
      empty.dispose();
    },undefined,()=>{ /* Clear-sky fallback remains fully playable offline. */ });
  }

  // Let local contact shadows merge into the large-scale shaded relief. A
  // hard cutoff at the orthographic border would follow the hiker like a box.
  const shadowChunk = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    'return mix( 1.0, shadow, shadowIntensity );',
    `vec2 alEdge = abs(shadowCoord.xy - 0.5);
     float alFade = smoothstep(0.33,0.5,max(alEdge.x,alEdge.y));
     return mix(1.0, shadow, shadowIntensity * (1.0-alFade));`);
  const patched = new WeakSet();
  function bindHaze(group) {
    group.traverse(object=>{
      if (!object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material || !material.fog || material.isShaderMaterial || patched.has(material)) continue;
        patched.add(material);
        const previous = material.onBeforeCompile;
        const oldKey = material.customProgramCacheKey;
        const defaultKey = oldKey === THREE.Material.prototype.customProgramCacheKey
          ? previous.toString() + ':alpine-haze-1' : null;
        material.customProgramCacheKey = function() {
          return defaultKey ?? (oldKey.call(this) + ':alpine-haze-1');
        };
        material.onBeforeCompile = function(shader, gl) {
          previous.call(this,shader,gl);
          if (!shader.vertexShader.includes('#include <fog_vertex>') ||
              !shader.fragmentShader.includes('#include <fog_fragment>')) return;
          shader.uniforms.uAlpineSun = uniforms.uSun;
          shader.uniforms.uAlpineWeather = uniforms.uWeather;
          shader.vertexShader = 'varying vec3 vAlpineRay;\n' + shader.vertexShader.replace(
            '#include <fog_vertex>', '#include <fog_vertex>\n vAlpineRay = mvPosition.xyz * mat3(viewMatrix);');
          shader.fragmentShader = 'varying vec3 vAlpineRay;\nuniform vec3 uAlpineSun;\nuniform vec2 uAlpineWeather;\n'
            + shader.fragmentShader.replace('#include <fog_fragment>', aerial)
              .replace('#include <shadowmap_pars_fragment>', shadowChunk);
        };
        material.needsUpdate = true;
      }
    });
  }

  const gradient = (...colors)=>colors.map(color=>new THREE.Color(color));
  const sunTint = gradient(0xfff1df,0xffbe7e,0xe6edff);
  const zenith = gradient(0xd6eaff,0xcad6ff,0xe1ebfd);
  const albedo = gradient(0xd3ba9c,0xe0a477,0xb2ac9e);
  const horizon = gradient(0xcddbed,0xe0cbc1,0xc1c9d2);
  const right = vec(), up = vec(), worldUp = vec(0,1,0);
  const eye = vec(-307,2330,1200);
  let lastWarm = -1, lastGrey = -1;
  function setMood(name,instant=false) {
    goal.set(name==='golden'?1:0, name==='overcast'?1:0);
    if (instant) { weather.copy(goal); update(0,eye); }
  }
  function tint(out,palette) {
    out.copy(palette[0]).lerp(palette[1],weather.x).lerp(palette[2],weather.y);
  }
  const roundTo = (v,d) => Math.round(v/d)*d-v;
  function update(dt=0,viewer=eye) {
    if (eye.distanceToSquared(viewer)>900*900) weather.copy(goal);
    eye.copy(viewer);
    dt = Math.min(0.2,Math.max(0,dt));
    elapsed += dt;
    if (!weather.equals(goal)) {
      weather.lerp(goal,1-Math.exp(-dt*3.1));
      if (weather.distanceToSquared(goal)<1e-6) weather.copy(goal);
    }
    const warm = weather.x, grey = weather.y;
    if (lastWarm!==warm || lastGrey!==grey) {
      lastWarm=warm; lastGrey=grey;
      direction.lerpVectors(dayDir,sunsetDir,warm).normalize();
      right.crossVectors(worldUp,direction).normalize();
      up.crossVectors(direction,right);
      tint(sun.color,sunTint); tint(bounce.color,zenith); tint(bounce.groundColor,albedo);
      tint(fog.color,horizon);
      sun.intensity = (2.95 + 0.38*warm) * (1-0.86*grey);
      bounce.intensity = 1.50 - 0.16*warm + 0.52*grey;
    }
    fog.density = (0.000164 + 0.000035*warm + 0.000119*grey)
                * Math.exp(Math.max(-0.25,Math.min(0.36,(2330-eye.y)*0.0003)));

    // Snap in light coordinates (not world X/Z) so walking doesn't make
    // contact shadows vibrate on the ground, even on steep trail gradients.
    const target = sun.target.position;
    target.copy(eye); target.y -= 1.4;
    target.addScaledVector(right,roundTo(target.dot(right),texel));
    target.addScaledVector(up,roundTo(target.dot(up),texel));
    target.addScaledVector(direction,roundTo(target.dot(direction),0.25));
    sun.position.copy(target).addScaledVector(direction,147);
    cloudEye.set((eye.x+307)/6900,(2330-eye.y)/6900,(eye.z-1200)/6900);
    // The weather front evolves slowly; coordinates stay bounded on long hikes.
    wind.set(-0.35*Math.sin(elapsed*0.0024),0.28*Math.sin(elapsed*0.00135));
    if (loaded) uniforms.uLoaded.value = Math.min(1,uniforms.uLoaded.value+dt*1.85);
  }
  function dispose() {
    disposed = true;
    scene.remove(vault,bounce,sun,sun.target);
    if (scene.fog===fog) scene.fog = previousFog;
    vault.geometry.dispose(); vault.material.dispose(); uniforms.uAlto.value.dispose();
    sun.shadow.dispose();
  }
  update();
  return {sun,direction,update,setMood,bindHaze,dispose};
}
