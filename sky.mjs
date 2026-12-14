// Tre Cime — daylight, aerial perspective and two independent wind layers.
// The bundled 4k lookup stores optical thickness, integrated sun visibility
// and high cirrus, not a background photograph. Its lower layer was baked by
// marching a procedural cumulus field and six light samples per dense step.
// Scattering, two-layer atmospheric extinction, parallax and local shadows
// share the same source of light across the sky, terrain and water reflections.

const skyVertex = /* glsl */`
  varying vec3 skyRay;
  varying vec4 lowAndHigh;
  varying vec2 middleDeck;
  uniform vec2 uWind;
  // World-plane intersection times ray.y, linear across every cube face.
  vec2 deckXZ(float invHeight, vec2 drift) {
    vec2 eye = cameraPosition.xz - vec2(-307.0,1200.0);
    float depth = 1.0 + (2330.0-cameraPosition.y)*invHeight;
    return position.xz*depth + position.y*(eye*invHeight + drift);
  }
  void main() {
    skyRay = position;
    lowAndHigh.xy = deckXZ(1.0/3650.0,1.62*uWind);
    lowAndHigh.zw = deckXZ(1.0/7950.0,vec2(1.34,0.61)*uWind);
    middleDeck = deckXZ(1.0/5280.0,vec2(0.75,1.13)*uWind);
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = clip.xyww;
  }
`;

const skyFragment = /* glsl */`
  varying vec3 skyRay;
  uniform sampler2D uAlto;
  varying vec4 lowAndHigh;
  varying vec2 middleDeck;
  uniform vec3 uSun;
  uniform vec3 uWeather;
  uniform float uDusk, uWinter;
  uniform vec2 uWind;
  uniform float uLoaded;

  // Explicit periodic derivatives keep a one-pixel seam from appearing at south.
  vec2 skyUV(vec3 v) {
    v = normalize(v);
    return vec2(atan(v.x, -v.z)*0.159154943+0.5,asin(clamp(v.y,0.,1.))*0.636619772);
  }
  vec2 periodic(vec2 delta) {
    delta.x-=floor(delta.x+0.5);
    return delta;
  }
  vec3 strata(vec3 v) {
    vec2 uv=skyUV(v);
    return textureGrad(uAlto,uv,periodic(dFdx(uv)),periodic(dFdy(uv))).rgb*uLoaded;
  }

  uniform float uCloudDetail;
  uniform sampler2D uCloudNoise;
  vec2 eddy(vec2 p) { return texture2D(uCloudNoise,p).rg - 0.5; }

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
    #ifdef LIMIDES_BASIN
      // Clear, dry high-altitude blue; a more humid layer lies lower
      // in the valley. All contributions are scene-linear, pre-ACES.
      float eastMist = glow * exp(-h*3.55);
      day = vec3(.011,.081,.402) + air*vec3(.088,.265,.679)
        + rim*vec3(.584,.596,.495) + rayleigh*vec3(.016,.032,.094)
        + lowMie*vec3(.079,.086,.077) + eastMist*vec3(.174,.175,.165);
      sunrise = vec3(.038,.087,.229) + air*vec3(.223,.230,.301)
        + rim*vec3(.564,.306,.124) + glow*vec3(.356,.174,.041)
        + lowMie*vec3(.112,.062,.018) + eastMist*vec3(.255,.09,.011)
        + vec3(.106,.038,.038)*exp(-abs(h-.109)*12.)*max(0.,-mu);
    #endif
    vec3 space = day*(1.0-warm) + evening*uWeather.x + sunrise*morning;
    vec3 light = mix(vec3(1.00,0.94,0.82),vec3(1.0,0.62,0.27),warm);
    // The anti-solar afterglow is rose; only the western aerosol lobe goes amber.
    float belt = exp(-abs(h-.104)*11.) * max(-mu,0.);
    vec3 dusk = vec3(.030,.064,.151) + vec3(.136,.125,.188)*air
      + vec3(.36,.146,.072)*rim + vec3(.15,.045,.071)*belt
      + glow*(vec3(.33,.069,-.17)*air + vec3(.61,.103,-.09)*rim);
    light = mix(light,vec3(1.,.47,.13),uDusk);
    space = mix(space,dusk,uDusk);
    // Clear winter air and low, warm directional scattering.
    if (uWinter>0.) {
      vec3 winter = vec3(.014,.079,.203) + vec3(.112,.288,.462)*air
        + vec3(.555,.486,.385)*rim + lowMie*vec3(.076,.068,.053);
      winter += warm*(vec3(.24,.066,.052)*belt + glow*vec3(.64,.162,.014));
      space = mix(space,winter,uWinter*(.86-.12*warm));
    }
    space += vec3(.15,.083,.019)*lowMie*warm*(.41-.22*uDusk);
    // 0.53° sun: limb-darkened disc and distinct forward and aureole lobes.
    float aa = max(.00004,.55*fwidth(angle));
    float disc = 1.-smoothstep(.00465-aa,.00465+aa,angle);
    float limb = sqrt(max(0.,1.-angle*angle*46248.));
    space += light*(disc*(8.+6.*limb) + 1.12*exp(-angle*48.) + .37*exp(-angle*7.));

    #ifdef LIMIDES_BASIN
      float goldWash = (morning + .58*(uWeather.x-uDusk))*(1.-grey);
      space += goldWash*vec3(1.,.568,.167)*(
        2.35*exp(-angle*28.) + .755*exp(-angle*5.8) + .73*eastMist);
      // A higher, more broken deck exposes the ridge. Keep the cloud
      // field fixed in world space and the original deep overcast.
      vec3 base = normalize(vec3(lowAndHigh.x,skyRay.y*mix(.605,1.,grey),lowAndHigh.y));
    #else
      vec3 base = normalize(vec3(lowAndHigh.x,skyRay.y,lowAndHigh.y));
    #endif
    vec3 highDeck = vec3(lowAndHigh.z,skyRay.y,lowAndHigh.w);
    vec3 bank = vec3(middleDeck.x,skyRay.y,middleDeck.y);
    vec2 delta = vec2(0.0);
    float fiber = 0.0;
    if (uCloudDetail > 0.5) {
      vec2 p = base.xz / (0.68+max(0.0,base.y));
      vec2 a = eddy(p*0.22+uWind*0.031);
      vec2 b = eddy(p*0.83+a*0.008-uWind*0.08);
      vec2 c = eddy(p*2.25+b*0.012+uWind*0.23);
      delta = 0.012*a+0.0055*b+0.0023*c;
      fiber = b.y+c.x;
      float px = max(length(dFdx(ray)),length(dFdy(ray)));
      float zoom = 1.0-smoothstep(0.00027,0.00075,px);
      if (uCloudDetail > 1.5 || zoom > 0.0) {
        vec2 d = (textureLod(uCloudNoise,p*7.8+c*0.008-uWind*0.49,
                 max(0.0,log2(max(px,0.00001)*2500.0))).rg-0.5)*max(zoom,uCloudDetail-1.0);
        delta += d*0.00114;
        fiber += d.y*0.8;
      }
    }
    base.xz += delta;
    base.y += delta.x*0.74;
    vec2 cuUV = skyUV(base), cuDx = periodic(dFdx(cuUV)), cuDy = periodic(dFdy(cuUV));
    vec2 cu = textureGrad(uAlto,cuUV,cuDx,cuDy).rg * uLoaded;
    float ice = strata(highDeck).b;
    vec2 farCu = strata(vec3(-bank.z,bank.y*1.98,bank.x)).rg;
    // Extinction across thin cirrus and a receding layer of broken clouds.
    vec3 shade = mix(vec3(0.141,0.195,0.299),vec3(0.181,0.119,0.142),warm);
    vec3 bright = mix(vec3(1.40,1.46,1.51),vec3(1.42,0.625,0.269),warm);
    shade = mix(shade,vec3(0.084,0.056,0.105),uDusk);
    bright = mix(bright,vec3(1.30,0.33,0.106),uDusk);
    vec3 veil = bright*(0.80+glow*0.44)+shade;
    space = mix(space,veil,ice*(0.12+0.11*warm));
    float distant = 0.48*smoothstep(0.043,0.24,h)*(1.0-smoothstep(0.30,0.60,h));
    #ifdef LIMIDES_BASIN
      distant *= mix(.49,1.,grey);
    #endif
    space = space*(1.0-farCu.r*distant)+(shade*farCu.r+
            bright*(0.77*farCu.g+0.19*farCu.r))*distant;

    // A sunward optical-depth difference relights the baked extinction.
    vec3 reach = uSun - ray*mu;
    vec2 forwardUV = periodic(skyUV(base+reach*0.039)-cuUV);
    float rimDepth = textureGrad(uAlto,cuUV+forwardUV,cuDx,cuDy).r;
    if (uCloudDetail>0.5) rimDepth = mix(rimDepth,textureGrad(uAlto,cuUV+0.28205*forwardUV,cuDx,cuDy).r,0.48);
    float exposed = cu.r - rimDepth*uLoaded;
    float lit = clamp(1.47*cu.g-0.196*cu.r,0.0,cu.r);
    lit = mix(lit,0.40*cu.r+0.29*cu.g,morning*0.83);
    lit = clamp(lit*(1.0-0.33*glow-0.25*uDusk)+
        cu.r*(0.31*exposed + 0.080*fiber*(0.24+lit)),0.0,cu.r);
    float fringe = cu.r*(1.0-cu.r);
    vec3 body = shade*cu.r+bright*lit+
        light*(fringe*(0.39+2.24*glow)+max(exposed,0.0)*cu.r*(0.11+0.63*glow));
    float clarity = (0.960-0.053*warm-0.48*uWinter*(1.0-grey))*smoothstep(0.046,0.29,h);
    #ifdef LIMIDES_BASIN
      clarity *= mix((.74+.16*smoothstep(.37,.96,cu.r))*(1.-.50*goldWash*glow),1.,grey);
    #endif
    vec3 sky = space*(1.0-clarity*cu.r)+body*clarity;
    if (grey>0.0001) {
      vec3 layer = strata(vec3(highDeck.z,highDeck.y*1.24,-highDeck.x));
      float tint = 0.24*ice+0.30*layer.b+0.08*layer.r+0.13*farCu.r+0.41*cu.r-0.39*cu.g;
      vec3 covered = vec3(0.320,0.376,0.455)*(1.0-tint)+
          rim*vec3(0.18,0.19,0.21)+vec3(0.27,0.251,0.225)*glow;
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
      float alAerosol = alDistance * (0.043 + 0.019*uDusk + 0.018*alWarm + 0.060*alGrey) * alMean;
      float alCosine = clamp(dot(vAlpineRay,uAlpineSun)/alRange,-1.0,1.0);
      float alMie = inversesqrt(1.2784-1.056*alCosine);
      alMie *= alMie * alMie;
      float alForward = clamp((alMie-0.45)*0.21,0.0,0.9)*(1.0-alGrey);
      float alLowHumidity = alDawn * alDistance * max(0.0,alMean-0.63) * 0.037;

      vec3 alBlue = mix(vec3(0.238,0.421,0.675),vec3(0.301,0.395,0.578),alWarm);
      vec3 alDust = mix(vec3(0.576,0.671,0.730),vec3(0.63,0.464,0.440),alWarm);
      alDust = mix(alDust, mix(vec3(0.83,0.856,0.875),vec3(1.31,0.824,0.390),alWarm),alForward);
      // Cool shadows in side valleys; single-scattered light near the western pass.
      alBlue = mix(alBlue,vec3(.197,.219,.415),uDusk);
      alDust = mix(alDust,mix(vec3(.456,.308,.344),vec3(1.31,.56,.155),alForward),uDusk);
      #ifdef LIMIDES_BASIN
        // Cool stone shoulders stay legible across the 3.6 km gap;
        // dawn lights the low mist where the sun cuts across the lake.
        float alBeam = alForward*alForward*alDawn;
        float alFade = exp(-max(0.,alMid-2170.)*.0036);
        alMolecular *= .84;
        alAerosol *= .72+.36*alWarm;
        alLowHumidity += .19*alBeam*alFade*smoothstep(56.,620.,alRange);
        alBlue = mix(vec3(.169,.337,.591),vec3(.282,.320,.484),alWarm);
        alDust = mix(vec3(.552,.664,.813),vec3(.693,.478,.398),alWarm);
        alDust = mix(alDust,mix(vec3(.95,.967,1.),vec3(1.62,.914,.303),alWarm),alForward);
      #endif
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

export function createSky(THREE, scene, renderer, winter = {value:0}, region) {
  const limides = region?.id === 'limides';
  const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
  // Bearings in the Limides metre frame: the ledge on Tofana catches
  // the SE key; the first light clears the eastern gap to its right.
  const solar=(a,e)=>{
    const r=Math.PI/180;
    return vec(Math.sin(a*r)*Math.cos(e*r),Math.sin(e*r),-Math.cos(a*r)*Math.cos(e*r));
  };
  const dayDir = limides ? solar(139,45.5) : vec(-0.64,0.59,0.49).normalize();
  const sunsetDir = limides ? solar(103,14.4) : vec(-0.876,0.235,0.420).normalize();
  const sunriseDir = limides ? solar(66,8.3) : vec(0.889,0.143,-0.435).normalize();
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
    shadow.normalBias = ultra ? 0.019 : 0.026;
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
  const sunsetMask={value:empty}, sunsetGain={value:0};
  // Tileable two-component velocity field; no extra download.
  const gusts = new Uint8Array(256 * 256 * 2);
  let seed = 0xacc173;
  for (let n=0;n<gusts.length;n++) {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    gusts[n] = seed>>>24;
  }
  const noiseRG = new THREE.DataTexture(gusts,256,256,THREE.RGFormat);
  noiseRG.wrapS = noiseRG.wrapT = THREE.RepeatWrapping;
  noiseRG.magFilter = THREE.LinearFilter;
  noiseRG.minFilter = THREE.LinearMipmapLinearFilter;
  noiseRG.generateMipmaps = noiseRG.needsUpdate = true;
  const wind = new THREE.Vector2();
  const uniforms = {
    uCloudNoise:{value:noiseRG}, uCloudDetail:{value:1},
    uDusk:{value:0}, uSun:{value:direction}, uWeather:{value:weather}, uWinter:winter,
    uWind:{value:wind}, uAlto:{value:empty}, uLoaded:{value:0}, uElevation:{value:2330}
  };
  const vault = new THREE.Mesh(
    new THREE.BoxGeometry(2,2,2),
    new THREE.ShaderMaterial({
      uniforms, vertexShader:skyVertex, fragmentShader:skyFragment,
      ...(limides ? {defines:{LIMIDES_BASIN:1}} : {}),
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
    function loadRidge(path,mask) {
      loader.load(new URL(path,import.meta.url).href,texture=>{
        if (disposed) { texture.dispose(); return; }
        texture.colorSpace = THREE.NoColorSpace;
        texture.flipY = false;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.needsUpdate = true;
        mask.value = texture;
        if (mask === ridgeMask) ridgeLoaded=true;
      },undefined,()=>{});
    }
    // Never project the Tre Cime shadow field onto a different basin.
    if (!limides) {
      loadRidge('./ridge-light.webp',ridgeMask);
      loadRidge('./ridge-sunset.webp',sunsetMask);
    } else {
      // Copernicus DEM / Limides, +/-6144 m, 24 m pitch. Three presampled
      // bearings and a separate dusk pass preserve the valley's alpenglow.
      loadRidge('./limides-light.webp',ridgeMask);
      loadRidge('./limides-sunset.webp',sunsetMask);
    }
  }

  // Let local contact shadows merge into the large-scale shaded relief. A
  // hard cutoff at the orthographic border would follow the hiker like a box.
  // Two normalized tent kernels with receiver/occluder separation.
  const shadowChunk = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    /#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?(?=#elif defined\( SHADOWMAP_TYPE_VSM \))/,
    `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 pixel = shadowCoord.xy*shadowMapSize-.5, phase=fract(pixel);
      float tight=0., wide=0., gap=0.;
      for(int sy=-1;sy<=2;++sy) for(int sx=-1;sx<=2;++sx) {
        vec2 offset=vec2(float(sx),float(sy));
        vec2 p=(floor(pixel)+.5+offset)/shadowMapSize;
        float dz=shadowCoord.z-unpackRGBAToDepth(texture2D(shadowMap,p));
        #ifdef USE_REVERSEDEPTHBUF
          dz=-dz;
        #endif
        vec2 dist=abs(offset-phase);
        vec2 a=max(1.-dist,vec2(0.)), b=1.-.5*dist;
        float hit=1.-step(dz,0.), weight=b.x*b.y*.25;
        tight+=hit*a.x*a.y;
        wide+=hit*weight;
        gap+=max(dz,0.)*weight;
      }
      float span=shadowMapSize.x>3072.?78.:66.;
      float radius=gap*263.5*.00465*shadowMapSize.x/(span*max(wide,.04));
      shadow=1.-mix(tight,wide,.23+.77*smoothstep(.18,1.58,radius));
    `).replace(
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
      if (uRidgeGain + uSunsetGain > 0.0) {
        vec2 alXZ = (cameraPosition.xz + vAlpineRay.xz) * 0.00008138020833 + 0.5;
        vec3 alMask = texture2D(uRidgeLight,alXZ).rgb;
        float alGold = uAlpineWeather.x, alDawn = uAlpineWeather.z;
        float alSet = uDusk*uSunsetGain;
        float alOccluded = uRidgeGain*dot(alMask,vec3((1.0-alGold-alDawn)*.82,(alGold-alSet)*.78,alDawn*.80));
        if (alSet > 0.) alOccluded += .90*alSet*texture2D(uSunsetMask,alXZ).r;
        vec2 alBounds = abs(alXZ - .5);
        alOccluded *= 1.-smoothstep(.47,.50,max(alBounds.x,alBounds.y));
        directLight.color *= 1.0-(1.0-uAlpineWeather.y)*alOccluded;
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
        const suffix=limides ? ':limides-basin-1' : ':alpine-haze-4';
        const defaultKey = oldKey === THREE.Material.prototype.customProgramCacheKey
          ? previous.toString() + suffix : null;
        material.customProgramCacheKey = function() {
          return defaultKey ?? (oldKey.call(this) + suffix);
        };
        material.onBeforeCompile = function(shader, gl) {
          previous.call(this,shader,gl);
          if (!shader.vertexShader.includes('#include <fog_vertex>') ||
              !shader.fragmentShader.includes('#include <fog_fragment>')) return;
          shader.uniforms.uDusk = uniforms.uDusk;
          shader.uniforms.uAlpineSun = uniforms.uSun;
          shader.uniforms.uAlpineWeather = uniforms.uWeather;
          shader.uniforms.uAlpineElevation = uniforms.uElevation;
          shader.uniforms.uRidgeLight = ridgeMask;
          shader.uniforms.uRidgeGain = ridgeGain;
          shader.uniforms.uSunsetMask = sunsetMask;
          shader.uniforms.uSunsetGain = sunsetGain;
          shader.vertexShader = 'varying vec3 vAlpineRay;\n' + shader.vertexShader.replace(
            '#include <fog_vertex>', '#include <fog_vertex>\n vAlpineRay = mvPosition.xyz * mat3(viewMatrix);');
          shader.fragmentShader = (limides?'#define LIMIDES_BASIN 1\n':'') + 'varying vec3 vAlpineRay;\nuniform vec3 uAlpineSun;\nuniform float uDusk;\nuniform vec3 uAlpineWeather;\nuniform float uAlpineElevation;\nuniform sampler2D uRidgeLight;\nuniform float uRidgeGain;\nuniform sampler2D uSunsetMask;\nuniform float uSunsetGain;\n'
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
  const sunTint = limides?gradient(0xfff5e6,0xffc680,0xe6edff,0xffbd74,0xff9851):gradient(0xfff1df,0xffc891,0xe6edff,0xffc584,0xff9f59);
  const zenith = limides?gradient(0xd0e5ff,0xc8dbff,0xe1ebfd,0xd1dbff,0xbfdbff):gradient(0xd6eaff,0xcbdcff,0xe1ebfd,0xc5d3ff,0xb6c9fb);
  const albedo = limides?gradient(0xd5b997,0xe5b58c,0xb2ac9e,0xe1a578,0xc89978):gradient(0xd3ba9c,0xd9b08f,0xb2ac9e,0xd1ae93,0xc0998f);
  const horizon = gradient(0xcddbed,0xe0cbc1,0xc1c9d2,0xd8ced0,0xc89c92);
  const right = vec(), up = vec(), worldUp = vec(0,1,0);
  const eye = vec(-307,2330,1200);
  const prevWeather = vec(-1,-1,-1);
  let duskGoal=0, lastSeason=-1;
  function setMood(name,instant=false) {
    duskGoal = name==='sunset' ? 1 : 0;
    goal.set(name==='golden'?1:duskGoal, name==='overcast'?1:0, name==='dawn'?1:0);
    if (instant) { weather.copy(goal); uniforms.uDusk.value=duskGoal; prevWeather.x=-1; update(0,eye); }
  }
  function tint(out,palette) {
    const [day,gold,over,dawn,last] = palette, d=uniforms.uDusk.value, {y,z} = weather, x=weather.x-d, w = 1-weather.x-y-z;
    out.setRGB(day.r*w+gold.r*x+over.r*y+dawn.r*z+last.r*d,
               day.g*w+gold.g*x+over.g*y+dawn.g*z+last.g*d,
               day.b*w+gold.b*x+over.b*y+dawn.b*z+last.b*d);
  }
  const roundTo = (v,d) => Math.round(v/d)*d-v;
  function update(dt=0,viewer=eye) {
    const jump=eye.distanceToSquared(viewer)>900*900;
    if (jump) weather.copy(goal);
    eye.copy(viewer);
    dt = Math.min(0.2,Math.max(0,dt));
    elapsed += dt;
    if (!weather.equals(goal)) {
      weather.lerp(goal,1-Math.exp(-dt*3.1));
      if (weather.distanceToSquared(goal)<1e-6) weather.copy(goal);
    }
    const {x:gold,y:grey,z:dawn} = weather, warm = gold+dawn;
    const old=uniforms.uDusk.value;
    const d=uniforms.uDusk.value=Math.min(gold,jump || Math.abs(old-duskGoal)<.0001
      ? duskGoal : duskGoal+(old-duskGoal)*Math.exp(-dt*3.1));
    if (d!==old || !prevWeather.equals(weather) || lastSeason!==winter.value) {
      lastSeason=winter.value;
      prevWeather.copy(weather);
      // Take the short angular arc, but avoid a spurious noon elevation when
      // changing directly between east dawn and west golden hour.
      const azDay = Math.atan2(dayDir.x,-dayDir.z);
      const azGold = Math.atan2(sunsetDir.x,-sunsetDir.z);
      const azDawn = Math.atan2(sunriseDir.x,-sunriseDir.z) - (limides?0:Math.PI*2);
      const az = azDay*(1-warm) + azGold*(gold-d) + azDawn*dawn + d*(limides?255:-95)*Math.PI/180;
      const elevation = Math.asin(dayDir.y)*(1-warm) + Math.asin(sunsetDir.y)*(gold-d) + Math.asin(sunriseDir.y)*dawn + d*(limides?6.3:3.7)*Math.PI/180;
      const ground = Math.cos(elevation);
      direction.set(Math.sin(az)*ground,Math.sin(elevation),-Math.cos(az)*ground);
      right.crossVectors(worldUp,direction).normalize();
      up.crossVectors(direction,right);
      tint(sun.color,sunTint); tint(bounce.color,zenith); tint(bounce.groundColor,albedo);
      tint(fog.color,horizon);
      const cold=lastSeason*(1-grey), amber=cold*warm;
      sun.color.r*=1+.115*amber; sun.color.g*=1-.13*amber; sun.color.b*=1-.29*amber;
      bounce.color.r*=1-.065*cold; bounce.color.b*=1+.05*cold;
      bounce.groundColor.b*=1+.28*cold;
      sun.intensity = (3.14 + 0.24*gold - 0.54*d - 0.08*dawn) * (1-0.87*grey);
      bounce.intensity = 1.42 - 0.13*gold - 0.12*d - 0.08*dawn + 0.58*grey;
      if (limides) {
        sun.intensity *= 1.065 + .18*d + .126*dawn;
        bounce.intensity *= 1.03-.079*d;
      }
    }
    uniforms.uCloudDetail.value = shadowQuality==='low'?0:shadowQuality==='ultra'?2:1;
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
    // The weather front evolves slowly; coordinates stay bounded on long hikes.
    wind.set(-0.31*Math.sin(elapsed*0.00152),0.26*Math.sin(elapsed*0.00108));
    if (loaded) uniforms.uLoaded.value = Math.min(1,uniforms.uLoaded.value+dt*1.85);
    if (sunsetMask.value!==empty) sunsetGain.value=Math.min(1,sunsetGain.value+dt*1.85);
    if (ridgeLoaded) ridgeGain.value = Math.min(1,ridgeGain.value+dt*1.85);
  }
  function dispose() {
    disposed = true;
    scene.remove(vault,bounce,sun,sun.target);
    if (scene.fog===fog) scene.fog = previousFog;
    vault.geometry.dispose(); vault.material.dispose();
    if (loaded) uniforms.uAlto.value.dispose();
    if (ridgeLoaded) ridgeMask.value.dispose();
    if (sunsetMask.value!==empty) sunsetMask.value.dispose();
    noiseRG.dispose();
    empty.dispose();
    releaseShadowTargets();
  }
  update();
  return {sun,direction,update,setMood,setQuality,bindHaze,dispose};
}
