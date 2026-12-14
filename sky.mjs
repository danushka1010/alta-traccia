// Tre Cime — daylight, aerial perspective and two independent wind layers.
// The bundled 4k lookup stores optical thickness, integrated sun visibility
// and high cirrus, not a background photograph. Its lower layer was baked by
// marching a procedural cumulus field and six light samples per dense step.
// Scattering, two-layer atmospheric extinction, parallax and local shadows
// share the same source of light across the sky, terrain and water reflections.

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
  uniform vec3 uWeather;
  uniform vec2 uWind;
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
    float warm = uWeather.x + uWeather.z, grey = uWeather.y, morning = uWeather.z;
    float rim = exp(-h * (8.1 + 5.2*morning));
    float air = exp(-h * 3.45);
    float forward = max(mu,0.0);
    float glow = forward * forward * forward;
    // Reduced two-lobe scattering: broad Rayleigh and narrow aerosol peaks.
    float rayleigh = 0.75 * (1.0 + mu * mu);
    float mie = inversesqrt(1.39 - 1.24 * mu);
    mie *= mie * mie;
    float lowMie = mie * (0.22 + 0.78 * air);

    vec3 day = vec3(0.018,0.105,0.362) +
        air * vec3(0.099,0.255,0.494) +
        rim * vec3(0.479,0.487,0.363) +
        rayleigh * vec3(0.012,0.027,0.065) +
        lowMie * vec3(0.062,0.063,0.057);
    vec3 evening = vec3(0.071,0.125,0.325) +
        air * vec3(0.163,0.175,0.255) +
        rim * vec3(0.501,0.275,0.119) +
        glow * vec3(0.36,0.127,0.022) +
        lowMie * vec3(0.145,0.061,0.017);
    vec3 sunrise = vec3(0.047,0.096,0.275) +
        air * vec3(0.149,0.172,0.236) +
        rim * vec3(0.46,0.26,0.168) +
        glow * vec3(0.31,0.13,0.012) +
        lowMie * vec3(0.097,0.042,0.011);
    // Gentle anti-solar rosy belt above the horizon on early walks.
    sunrise += vec3(0.084,0.022,0.031)*exp(-abs(h-0.095)*15.0)*max(0.0,-mu);
    vec3 space = day*(1.0-warm) + evening*uWeather.x + sunrise*morning;
    vec3 light = mix(vec3(1.00,0.94,0.82),vec3(1.0,0.62,0.27),warm);
    float aa = 0.55 * fwidth(angle);
    float disc = 1.0 - smoothstep(0.0043-aa,0.0051+aa,angle);
    space += light * (disc * 10.0 + 0.72 * exp(-angle*26.0) + 0.33 * exp(-angle*8.2));

    vec3 lower = ray + h * (uCloudEye + vec3(uWind.x,0.0,uWind.y));
    vec3 upper = ray + h * (0.48 * uCloudEye + vec3(1.40*uWind.x,0.0,0.64*uWind.y));
    vec2 cu = strata(lower).rg;
    float cirrus = strata(upper).b;
    vec3 veil = mix(vec3(1.33,1.41,1.47), vec3(1.49,0.93,0.65),warm);
    space = mix(space, veil + light*glow*0.42, cirrus * (0.095 + 0.044*warm));
    vec3 shadow = mix(vec3(0.225,0.315,0.444),vec3(0.25,0.236,0.293),warm);
    vec3 white = mix(vec3(1.38,1.39,1.36),vec3(1.41,0.82,0.41),warm);
    float through = mix(cu.g, 0.56*cu.g + 0.28*cu.r, morning);
    vec3 cumulus = shadow * cu.r + white * through;
    cumulus += light * ((1.0-cu.r) * cu.r * glow*1.10 + through*glow*0.34);
    float clarity = mix(0.96,0.88,warm) * smoothstep(0.065,0.35,h);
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
    // Gate the extra arithmetic off on the ground at our feet.
    if (vFogDepth > 53.0) {
      float alRange = length(vAlpineRay);
      float alWarm = uAlpineWeather.x + uAlpineWeather.z;
      float alGrey = uAlpineWeather.y;
      float alDawn = uAlpineWeather.z;
      // Integrate exponential aerosol profile between the camera and the ridge
      // using stable midpoint quadrature (two-node Gauss over this interval).
      float alMid = uAlpineElevation + 0.5 * vAlpineRay.y;
      float alHalf = 0.288675 * vAlpineRay.y;
      float alA = exp(clamp((2140.0-alMid-alHalf)*0.00078,-1.7,1.5));
      float alB = exp(clamp((2140.0-alMid+alHalf)*0.00078,-1.7,1.5));
      float alMean = 0.5*(alA+alB);
      float alDistance = max(alRange-52.0,0.0) * 0.001;
      float alMolecular = alDistance * 0.042 * clamp(1.0+(2200.0-alMid)*0.00011,0.66,1.30);
      float alAerosol = alDistance * (0.043 + 0.018*alWarm + 0.060*alGrey) * alMean;
      float alCosine = clamp(dot(vAlpineRay,uAlpineSun)/alRange,-1.0,1.0);
      float alMie = inversesqrt(1.2784-1.056*alCosine);
      alMie *= alMie * alMie;
      float alForward = clamp((alMie-0.45)*0.21,0.0,0.9)*(1.0-alGrey);
      float alLowHumidity = alDawn * alDistance * max(0.0,alMean-0.63) * 0.037;

      vec3 alBlue = mix(vec3(0.238,0.421,0.675),vec3(0.301,0.395,0.578),alWarm);
      vec3 alDust = mix(vec3(0.576,0.671,0.730),vec3(0.63,0.464,0.440),alWarm);
      alDust = mix(alDust, mix(vec3(0.83,0.856,0.875),vec3(1.31,0.824,0.390),alWarm),alForward);
      vec3 alRayBeta = vec3(0.69,0.93,1.39) * alMolecular;
      vec3 alMieBeta = vec3(1.0,0.965,0.895) * (alAerosol+alLowHumidity);
      vec3 alBeta = alRayBeta + alMieBeta;
      vec3 alLight = mix((alRayBeta*alBlue+alMieBeta*alDust)/max(alBeta,vec3(0.0001)),
                        vec3(0.483,0.545,0.61),alGrey*0.64);
      vec3 alTr = exp(-alBeta);
      gl_FragColor.rgb = gl_FragColor.rgb * alTr + alLight * (1.0-alTr);
    }
  #endif
`;

export function createSky(THREE, scene, renderer) {
  const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
  const dayDir = vec(-0.64,0.59,0.49).normalize();
  const sunsetDir = vec(-0.876,0.235,0.420).normalize();
  const sunriseDir = vec(0.889,0.143,-0.435).normalize();
  const direction = dayDir.clone(), weather = vec(), goal = weather.clone();
  const sun = new THREE.DirectionalLight(0xfff1df,2.95);
  const bounce = new THREE.HemisphereLight(0xd6eaff,0xd3ba9c,1.5);
  const fog = new THREE.FogExp2(0xc4d6e6,0.000105);
  const previousFog = scene.fog;
  scene.fog = fog;
  scene.add(bounce,sun,sun.target);
  sun.name = 'Sole / Dolomiti';
  bounce.name = 'Luce diffusa';
  sun.castShadow = true; // renderer.shadowMap.enabled is owned by the quality switch
  const shadow = sun.shadow;
  const textureLimit = renderer?.capabilities?.maxTextureSize || 2048;
  const normalMap = Math.min(2048,textureLimit);
  const ultraMap = textureLimit >= 4096 ? 4096 : normalMap;
  let shadowTexel = 66 / normalMap, shadowQuality = 'high';
  function releaseShadowTargets() {
    shadow.dispose();
    shadow.map = shadow.mapPass = null;
  }
  function configureShadow(mode) {
    const ultra = mode==='ultra' && ultraMap>normalMap;
    const size = ultra ? ultraMap : normalMap;
    const span = ultra ? 78 : 66;
    shadowTexel = span / size;
    shadow.mapSize.set(size,size);
    Object.assign(shadow.camera,{
      left:-span/2,right:span/2,top:span/2,bottom:-span/2,near:0.5,far:264
    });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = ultra ? -0.000039 : -0.000045;
    shadow.normalBias = ultra ? 0.022 : 0.032;
    shadow.radius = 1.8;
  }
  configureShadow(shadowQuality);
  function setQuality(mode) {
    const next = mode==='low' ? 'low' : mode==='ultra' && ultraMap>normalMap ? 'ultra' : 'high';
    if (disposed || next===shadowQuality) return;
    const resized = (next==='ultra') !== (shadowQuality==='ultra');
    shadowQuality = next;
    if (resized || next==='low') releaseShadowTargets();
    if (resized) configureShadow(next);
    shadow.needsUpdate = true;
    if (renderer?.shadowMap) renderer.shadowMap.needsUpdate = true;
    update(0,eye);
  }

  const empty = new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);
  empty.needsUpdate = true;
  const ridgeMask = {value:empty}, ridgeGain = {value:0};
  const cloudEye = vec(), wind = new THREE.Vector2();
  const uniforms = {
    uSun:{value:direction}, uWeather:{value:weather}, uCloudEye:{value:cloudEye},
    uWind:{value:wind}, uAlto:{value:empty}, uLoaded:{value:0}, uElevation:{value:2330}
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
  let disposed = false, elapsed = 0, loaded = false, ridgeLoaded = false;
  if (typeof document !== 'undefined') {
    const path = new URL('./alto.webp',import.meta.url);
    const loader = new THREE.TextureLoader();
    loader.load(path.href,texture=>{
      if (disposed) { texture.dispose(); return; }
      texture.colorSpace = THREE.NoColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      uniforms.uAlto.value = texture;
      loaded = true;
    },undefined,()=>{ /* Clear-sky fallback remains fully playable offline. */ });
    loader.load(new URL('./ridge-light.webp',import.meta.url).href,texture=>{
      if (disposed) { texture.dispose(); return; }
      texture.colorSpace = THREE.NoColorSpace;
      texture.flipY = false; // row 0 is the north edge of the DEM (-Z)
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.needsUpdate = true;
      ridgeMask.value = texture;
      ridgeLoaded = true;
    },undefined,()=>{ /* Ground materials retain their normal local shadows. */ });
  }

  // Let local contact shadows merge into the large-scale shaded relief. A
  // hard cutoff at the orthographic border would follow the hiker like a box.
  const shadowChunk = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    'return mix( 1.0, shadow, shadowIntensity );',
    `vec2 alEdge = abs(shadowCoord.xy - 0.5);
     float alFade = smoothstep(0.33,0.5,max(alEdge.x,alEdge.y));
     return mix(1.0, shadow, shadowIntensity * (1.0-alFade));`);
  // A baked 12 m horizontal horizon map restores long shadows from entire
  // opposing summits where the local moving shadow camera cannot reach. One
  // texture sample for the sun only; skylight and contact shadow remain live.
  const lightChunk = THREE.ShaderChunk.lights_fragment_begin.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
    #if defined(USE_FOG) && defined(FOG_EXP2)
      if (uRidgeGain > 0.0) {
        vec2 alXZ = (cameraPosition.xz + vAlpineRay.xz) * 0.00008138020833 + 0.5;
        vec3 alMask = texture2D(uRidgeLight,alXZ).rgb;
        float alGold = uAlpineWeather.x, alDawn = uAlpineWeather.z;
        float alOccluded = dot(alMask,vec3((1.0-alGold-alDawn)*0.68,alGold*0.60,alDawn*0.62));
        directLight.color *= 1.0-uRidgeGain*(1.0-uAlpineWeather.y)*alOccluded;
      }
    #endif`);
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
          ? previous.toString() + ':alpine-haze-2' : null;
        material.customProgramCacheKey = function() {
          return defaultKey ?? (oldKey.call(this) + ':alpine-haze-2');
        };
        material.onBeforeCompile = function(shader, gl) {
          previous.call(this,shader,gl);
          if (!shader.vertexShader.includes('#include <fog_vertex>') ||
              !shader.fragmentShader.includes('#include <fog_fragment>')) return;
          shader.uniforms.uAlpineSun = uniforms.uSun;
          shader.uniforms.uAlpineWeather = uniforms.uWeather;
          shader.uniforms.uAlpineElevation = uniforms.uElevation;
          shader.uniforms.uRidgeLight = ridgeMask;
          shader.uniforms.uRidgeGain = ridgeGain;
          shader.vertexShader = 'varying vec3 vAlpineRay;\n' + shader.vertexShader.replace(
            '#include <fog_vertex>', '#include <fog_vertex>\n vAlpineRay = mvPosition.xyz * mat3(viewMatrix);');
          shader.fragmentShader = 'varying vec3 vAlpineRay;\nuniform vec3 uAlpineSun;\nuniform vec3 uAlpineWeather;\nuniform float uAlpineElevation;\nuniform sampler2D uRidgeLight;\nuniform float uRidgeGain;\n'
            + shader.fragmentShader.replace('#include <tonemapping_fragment>', aerial+'\n#include <tonemapping_fragment>')
              .replace('#include <fog_fragment>', '#if !defined(FOG_EXP2)\n#include <fog_fragment>\n#endif')
              .replace('#include <shadowmap_pars_fragment>', shadowChunk)
              .replace('#include <lights_fragment_begin>', lightChunk);
        };
        material.needsUpdate = true;
      }
    });
  }

  const gradient = (...colors)=>colors.map(color=>new THREE.Color(color));
  const sunTint = gradient(0xfff1df,0xffc891,0xe6edff,0xffc584);
  const zenith = gradient(0xd6eaff,0xcbdcff,0xe1ebfd,0xc5d3ff);
  const albedo = gradient(0xd3ba9c,0xd9b08f,0xb2ac9e,0xd1ae93);
  const horizon = gradient(0xcddbed,0xe0cbc1,0xc1c9d2,0xd8ced0);
  const right = vec(), up = vec(), worldUp = vec(0,1,0);
  const eye = vec(-307,2330,1200);
  const prevWeather = vec(-1,-1,-1);
  function setMood(name,instant=false) {
    goal.set(name==='golden'?1:0, name==='overcast'?1:0, name==='dawn'?1:0);
    if (instant) { weather.copy(goal); update(0,eye); }
  }
  function tint(out,palette) {
    const [day,gold,over,dawn] = palette, {x,y,z} = weather, w = 1-x-y-z;
    out.setRGB(day.r*w+gold.r*x+over.r*y+dawn.r*z,
               day.g*w+gold.g*x+over.g*y+dawn.g*z,
               day.b*w+gold.b*x+over.b*y+dawn.b*z);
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
    const {x:gold,y:grey,z:dawn} = weather, warm = gold+dawn;
    if (!prevWeather.equals(weather)) {
      prevWeather.copy(weather);
      // Take the short angular arc, but avoid a spurious noon elevation when
      // changing directly between east dawn and west golden hour.
      const azDay = Math.atan2(dayDir.x,-dayDir.z);
      const azGold = Math.atan2(sunsetDir.x,-sunsetDir.z);
      const azDawn = Math.atan2(sunriseDir.x,-sunriseDir.z) - Math.PI*2;
      const az = azDay*(1-warm) + azGold*gold + azDawn*dawn;
      const elevation = Math.asin(dayDir.y)*(1-warm) + Math.asin(sunsetDir.y)*gold + Math.asin(sunriseDir.y)*dawn;
      const ground = Math.cos(elevation);
      direction.set(Math.sin(az)*ground,Math.sin(elevation),-Math.cos(az)*ground);
      right.crossVectors(worldUp,direction).normalize();
      up.crossVectors(direction,right);
      tint(sun.color,sunTint); tint(bounce.color,zenith); tint(bounce.groundColor,albedo);
      tint(fog.color,horizon);
      sun.intensity = (3.14 + 0.24*gold - 0.08*dawn) * (1-0.87*grey);
      bounce.intensity = 1.42 - 0.13*gold - 0.08*dawn + 0.58*grey;
    }
    uniforms.uElevation.value = eye.y;
    // Fallback for objects/materials that aren't opted into the layered model.
    fog.density = (0.000105 + 0.000016*warm + 0.000072*grey)
                * Math.exp(Math.max(-0.30,Math.min(0.40,(2330-eye.y)*0.00032)));

    // Snap in light coordinates (not world X/Z) so walking doesn't make
    // contact shadows vibrate on the ground, even on steep trail gradients.
    const target = sun.target.position;
    target.copy(eye); target.y -= 1.4;
    target.addScaledVector(right,roundTo(target.dot(right),shadowTexel));
    target.addScaledVector(up,roundTo(target.dot(up),shadowTexel));
    target.addScaledVector(direction,roundTo(target.dot(direction),0.25));
    sun.position.copy(target).addScaledVector(direction,147);
    cloudEye.set((eye.x+307)/6900,(2330-eye.y)/6900,(eye.z-1200)/6900);
    // The weather front evolves slowly; coordinates stay bounded on long hikes.
    wind.set(-0.35*Math.sin(elapsed*0.0024),0.28*Math.sin(elapsed*0.00135));
    if (loaded) uniforms.uLoaded.value = Math.min(1,uniforms.uLoaded.value+dt*1.85);
    if (ridgeLoaded) ridgeGain.value = Math.min(1,ridgeGain.value+dt*1.85);
  }
  function dispose() {
    disposed = true;
    scene.remove(vault,bounce,sun,sun.target);
    if (scene.fog===fog) scene.fog = previousFog;
    vault.geometry.dispose(); vault.material.dispose();
    if (loaded) uniforms.uAlto.value.dispose();
    if (ridgeLoaded) ridgeMask.value.dispose();
    empty.dispose();
    releaseShadowTargets();
  }
  update();
  return {sun,direction,update,setMood,setQuality,bindHaze,dispose};
}
