// Scène WebGL : plats en vrai relief, salle du restaurant éclairée par le doigt, fumée.
// Aucune bibliothèque. Si WebGL2 manque, creerScene() renvoie null et la page garde ses images.
function creerScene(toile, plateau) {
  const gl = toile.getContext('webgl2', { alpha: false, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;

  const BRUIT = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*bruit(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
  const PLEIN = `#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,.999,1);}`;

  // La photo de la salle : profondeur, lumière qui suit le doigt, ombres, feu vivant.
  const MUR = `#version 300 es
  precision highp float;out vec4 o;uniform sampler2D fond,profondeur;
  uniform vec2 taille,lumiere,cadreO,cadreT,decal;uniform float echelle,temps,sombre,portee;${BRUIT}
  float lum(vec2 u,float n){return dot(textureLod(fond,u,n).rgb,vec3(.33,.5,.17));}
  void main(){
    vec2 px=vec2(gl_FragCoord.x,taille.y-gl_FragCoord.y)/echelle;
    vec2 u=(px-cadreO)/cadreT;
    float z=texture(profondeur,u).r;u-=decal*(z-.35);z=texture(profondeur,u).r;
    vec3 c=texture(fond,u).rgb;
    // relief : volumes de la salle, puis grain de l'enduit et des carreaux
    vec2 e=vec2(3./1024.,3./576.);
    vec2 g=vec2(texture(profondeur,u+vec2(e.x,0)).r-texture(profondeur,u-vec2(e.x,0)).r,texture(profondeur,u+vec2(0,e.y)).r-texture(profondeur,u-vec2(0,e.y)).r);
    vec2 t=vec2(2.5/2400.,2.5/1351.),k=vec2(lum(u+vec2(t.x,0),1.)-lum(u-vec2(t.x,0),1.),lum(u+vec2(0,t.y),1.)-lum(u-vec2(0,t.y),1.));
    vec2 T=t*7.,K=vec2(lum(u+vec2(T.x,0),4.)-lum(u-vec2(T.x,0),4.),lum(u+vec2(0,T.y),4.)-lum(u-vec2(0,T.y),4.));
    vec3 n=normalize(vec3(-g*3.2-k*2.6-K*2.2,1.));
    vec2 v=(lumiere-px)/portee;float d2=dot(v,v);
    vec3 l=normalize(vec3(v,.55));float nd=max(dot(n,l),0.);
    float halo=1./(1.+d2*1.5);
    float eclat=pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),24.)*halo;
    vec3 r=c*(.5+.95*nd*halo)+c*vec3(1.,.93,.78)*eclat*.55;
    // le feu et les lampes vacillent
    float chaud=smoothstep(.12,.5,c.r-c.b)*smoothstep(.35,.9,c.r);
    float foyer=exp(-dot((u-vec2(.965,.45))*vec2(6.,5.),(u-vec2(.965,.45))*vec2(6.,5.)));
    float f=bruit(vec2(temps*5.,2.))*.6+bruit(vec2(temps*11.,7.))*.4;
    r+=c*chaud*.35;r*=1.+foyer*(f-.35)*.75;
    r*=mix(1.,.62+.38*smoothstep(.0,.5,px.x*echelle/taille.x),sombre);
    r*=1.-(1.-sombre)*.42*smoothstep(.3,.0,px.y*echelle/taille.y);
    r*=1.-mix(.55,.3,sombre)*smoothstep(.62,.95,px.y*echelle/taille.y);
    o=vec4(r,1);
  }`;

  const PLAT_V = `#version 300 es
  precision highp float;in vec2 a;out vec2 uv;out vec3 pos;
  uniform sampler2D relief;uniform mat3 rot;uniform vec2 taille,centre;uniform float echelle,rayon,haut,temps,chaleur,ombre;uniform vec4 appui;uniform vec2 porte;${BRUIT}
  void main(){
    uv=a*.5+.5;vec2 t=vec2(uv.x,1.-uv.y);float h=texture(relief,t).r;
    float fremis=(bruit(a*9.+temps*1.7)-.5)*.035*chaleur*smoothstep(.1,.4,h);
    vec2 d=a-appui.xy;float creux=appui.z*exp(-dot(d,d)*16.);
    float onde=appui.w*sin(length(d)*16.-temps*13.)*exp(-dot(d,d)*3.)*.035;
    vec3 p=vec3(a,h*haut+(fremis-creux*.2+onde)*step(.02,h));
    if(ombre>0.)p.z=0.;
    p=rot*p;pos=p;
    if(ombre>0.)p+=vec3(porte*(ombre>1.5?.35:1.),-.12);
    float per=4.6/(4.6-p.z);vec2 px=centre+vec2(p.x,-p.y)*per*rayon;
    vec2 n=px*echelle/taille*2.-1.;gl_Position=vec4(n.x,-n.y,-p.z*.3,1);
  }`;
  const PLAT_F = `#version 300 es
  precision highp float;in vec2 uv;in vec3 pos;out vec4 o;
  uniform sampler2D image,relief;uniform mat3 rot;uniform vec3 lum;uniform float haut,chaleur,ombre,opacite;
  void main(){
    vec2 t=vec2(uv.x,1.-uv.y);
    if(ombre>0.){float m=textureLod(image,t,mix(5.4,4.,ombre-1.)).a;o=vec4(0,0,0,m*mix(.5,.6,ombre-1.)*opacite);return;}
    vec4 c=texture(image,t);if(c.a<.02)discard;
    // pente mesurée large et lissée : le relief est codé sur 8 bits
    float e=3./512.,hx=0.,hy=0.;
    for(int i=-1;i<=1;i++){float k=float(i)*e;
      hx+=textureLod(relief,t+vec2(e,k),1.6).r-textureLod(relief,t+vec2(-e,k),1.6).r;
      hy+=textureLod(relief,t+vec2(k,e),1.6).r-textureLod(relief,t+vec2(k,-e),1.6).r;}
    hx/=9.;hy/=9.;
    vec3 g=vec3(.33,.5,.17);float ec=1./1024.;
    float dx=dot(texture(image,t+vec2(ec,0)).rgb-texture(image,t-vec2(ec,0)).rgb,g),dy=dot(texture(image,t+vec2(0,ec)).rgb-texture(image,t-vec2(0,ec)).rgb,g);
    vec3 n=normalize(vec3(-(hx*haut*128.)-dx*.35,(hy*haut*128.)+dy*.35,1.));n=rot*n;
    vec3 l=normalize(lum-pos);float nd=max(dot(n,l),0.);
    vec3 r=normalize(l+vec3(0,0,1));float brill=dot(c.rgb,vec3(.33));
    float sp=pow(max(dot(n,r),0.),46.)*(.2+.8*brill);
    vec3 k=c.rgb*(.5+.66*nd)+vec3(1.,.93,.8)*sp*.27*c.a;
    k+=c.rgb*vec3(1.,.36,.08)*(.1+.5*chaleur)*pow(1.-max(n.z,0.),1.5);
    k+=c.rgb*vec3(.5,.16,.02)*chaleur*.35;
    o=vec4(min(k,c.a),c.a)*opacite;
  }`;
  const FUMEE = `#version 300 es
  precision highp float;out vec4 o;uniform vec2 taille,centre,vent;uniform float echelle,rayon,temps,force;${BRUIT}
  void main(){
    vec2 px=vec2(gl_FragCoord.x,taille.y-gl_FragCoord.y)/echelle;
    vec2 p=(px-centre)/rayon;p.y=-p.y;               // 0 au centre du plat, vers le haut
    float y=p.y+.55;if(y<0.||y>3.||abs(p.x)>1.9){o=vec4(0);return;}
    float x=p.x-vent.x*y*y*.22;
    float m=temps*.42;
    // deux déformations successives : la fumée s'enroule au lieu de monter droit
    vec2 q=vec2(x*1.7,y*1.15-m);
    vec2 w=vec2(fbm(q+vec2(0,m*.2)),fbm(q+vec2(5.2,1.3-m*.15)))-.5;
    vec2 v=vec2(x*1.9,y*1.25-m*1.25)+w*(1.2+1.5*y);
    float f=fbm(v+3.);
    float fil=1.-abs(2.*fbm(v*1.7+w+9.)-1.);
    float volutes=smoothstep(.36,.74,f)*(.35+.9*pow(fil,3.));
    float forme=smoothstep(0.,.5,y)*smoothstep(2.6,.9,y)*exp(-x*x*(1.7-.35*y));
    float a=volutes*forme*force;a=1.-exp(-a*1.5);
    o=vec4(vec3(.97,.98,.95)*a,a);
  }`;

  function programme(v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  let mur, plat, fumee;
  try { mur = programme(PLEIN, MUR); plat = programme(PLAT_V, PLAT_F); fumee = programme(PLEIN, FUMEE); }
  catch (e) { console.warn('Relief indisponible', e.message); return null; }

  // Grille du plat
  const N = 150, pts = new Float32Array((N + 1) ** 2 * 2), idx = new Uint32Array(N * N * 6);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++) { pts[k++] = i / N * 2 - 1; pts[k++] = j / N * 2 - 1; }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.set([a, a + 1, b, a + 1, b + 1, b], k); k += 6; }
  const grille = gl.createVertexArray(), vide = gl.createVertexArray();
  gl.bindVertexArray(grille);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

  const textures = {};
  function charger(id) {
    return textures[id] ||= Promise.all([`scene/${id}.webp`, `scene/${id}-relief.webp`].map(async (src, n) => {
      const im = new Image(); im.src = src; await im.decode();
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, n === 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }));
  }

  // Fond : photo et carte de profondeur
  let fond = null;
  const texture = (src) => { const im = new Image(); im.src = src; return im.decode().then(() => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }); };
  const pret = Promise.all(['img/fond.webp', 'scene/fond-profondeur.webp'].map(texture)).then(t => { fond = t; toile.classList.add('pret'); if (!e.boucle) dessiner(); });

  const e = {
    lever: 0,
    produit: null, tex: null, chaleur: 1, bouffee: 0, entree: 1, sortie: 0,
    tour: 0, vTour: 0, lacet: 0, vLacet: 0,                    // rotation à la main
    ix: 0, iy: 0, cx: 0, cy: 0,                               // inclinaison actuelle / voulue
    lx: 0, ly: 0, llx: 0, lly: 0,                             // lumière
    ax: 0, ay: 0, creux: 0, vCreux: 0, tenu: false, onde: 0, ventx: 0,
    W: 0, H: 0, d: 1, centre: [0, 0], rayon: 100, temps: 0, actif: true, visible: true, dernier: 0
  };
  let qualite = 1, lent = 0, attente = null;

  function mesurer() {
    const b = toile.getBoundingClientRect(), r = plateau.getBoundingClientRect();
    e.W = b.width; e.H = b.height; e.d = Math.min(devicePixelRatio || 1, 1.75) * qualite;
    const w = Math.round(e.W * e.d), h = Math.round(e.H * e.d);
    if (toile.width !== w || toile.height !== h) { toile.width = w; toile.height = h; }
    e.centre = [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; e.rayon = Math.min(r.width, r.height) / 2;
    if (!e.lx && !e.ly) { e.lx = e.llx = e.centre[0] - e.rayon * .7; e.ly = e.lly = e.centre[1] - e.rayon * .9; }
  }

  const mul = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
  const RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
  const RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
  const RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
  const lisse = t => 1 - (1 - t) ** 3;
  let R = RX(0);

  function image(ms) {
    e.boucle = 0;
    if (!e.actif || !e.visible) return;
    const reel = (ms - e.dernier) / 1000, dt = Math.min(.05, Math.max(0, reel)); e.dernier = ms; e.temps += dt;
    // Téléphone trop lent : on baisse la définition plutôt que la fluidité.
    if (reel > .03 && reel < .5) lent++; else lent = Math.max(0, lent - .5);
    if (lent > 40 && qualite > .5) { qualite -= .17; lent = 0; mesurer(); }
    avancer(dt); dessiner();
    e.boucle = requestAnimationFrame(image);
  }

  function avancer(dt) {
    const rond = e.produit?.rond, k = 1 - Math.exp(-dt * 7);
    const repos = Math.sin(e.temps * .7) * .09, repos2 = Math.cos(e.temps * .53) * .05;
    e.ix += (e.cx + repos - e.ix) * k; e.iy += (e.cy + repos2 - e.iy) * k;
    const derive = e.rayon * .5;
    e.llx += (e.lx + Math.sin(e.temps * .45) * derive - e.llx) * k; e.lly += (e.ly + Math.cos(e.temps * .37) * derive * .5 - e.lly) * k;
    if (rond) { if (!e.tenu) { e.vTour += (.16 - e.vTour) * (1 - Math.exp(-dt * 1.3)); e.tour += e.vTour * dt; } }
    else if (!e.tenu) { e.vLacet += (-e.lacet * 34 - e.vLacet * 5) * dt; e.lacet += e.vLacet * dt; }
    e.vCreux += (((e.tenu ? .75 : 0) - e.creux) * 190 - e.vCreux * 11) * dt; e.creux += e.vCreux * dt;
    e.onde *= Math.exp(-dt * 2.4); e.bouffee *= Math.exp(-dt * .9); e.lever += ((e.tenu ? 1 : 0) - e.lever) * (1 - Math.exp(-dt * 6)); e.ventx += ((e.cx * 1.6 + e.vTour * .12) - e.ventx) * (1 - Math.exp(-dt * 2));
    e.chaleur += (.3 - e.chaleur) * (1 - Math.exp(-dt * .55));
    if (attente) { e.sortie += dt / .32; if (e.sortie >= 1) { Object.assign(e, attente, { sortie: 0, entree: 0, chaleur: 1, bouffee: 1.5, tour: 0, vTour: 5, lacet: 0, vLacet: 0 }); attente = null; } }
    else if (e.tex && e.entree < 1) e.entree = Math.min(1, e.entree + dt / .85);
  }

  function dessiner() {
    const w = toile.width, h = toile.height, d = e.d;
    gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    if (!fond) return;
    const petit = e.W < 820, ech = Math.max(e.W / 2400, e.H / 1351) * 1.05, tw = 2400 * ech, th = 1351 * ech;
    // cadrage : sur téléphone on garde le pizzaiolo et le four
    const ox = Math.min(0, Math.max(e.W - tw, e.W * .5 - tw * (petit ? .815 : .5))), oy = Math.min(0, Math.max(e.H - th, (e.H - th) * .6));
    gl.useProgram(mur.p); gl.bindVertexArray(vide);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fond[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fond[1]);
    gl.uniform1i(mur.u.fond, 0); gl.uniform1i(mur.u.profondeur, 1);
    gl.uniform2f(mur.u.taille, w, h); gl.uniform1f(mur.u.echelle, d); gl.uniform2f(mur.u.lumiere, e.llx, e.lly);
    gl.uniform2f(mur.u.cadreO, ox, oy); gl.uniform2f(mur.u.cadreT, tw, th); gl.uniform2f(mur.u.decal, e.ix * .02, e.iy * .016);
    gl.uniform1f(mur.u.temps, e.temps); gl.uniform1f(mur.u.sombre, petit ? 0 : 1); gl.uniform1f(mur.u.portee, petit ? 330 : 560);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!e.tex) return;

    const en = lisse(e.entree), so = e.sortie * e.sortie, rond = e.produit.rond;
    const inc = rond ? -.98 + .4 * e.lever : -.16 + .1 * e.lever;
    R = mul(RY(e.ix * (rond ? .55 : .75) + e.lacet - so * 1.1), mul(RX(inc + e.iy * .55 + (1 - en) * -.7), RZ(rond ? e.tour + (1 - en) * -3 : (1 - en) * -.5)));
    const rot = new Float32Array([R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]);
    const ray = e.rayon * e.produit.taille * (.35 + .65 * en) * (1 - so * .4), cx = e.centre[0] + so * e.W * .9, cy = e.centre[1] + (1 - en) * e.H * .55;
    gl.useProgram(plat.p); gl.bindVertexArray(grille); const u = plat.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.tex[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, e.tex[1]);
    gl.uniform1i(u.image, 0); gl.uniform1i(u.relief, 1); gl.uniformMatrix3fv(u.rot, false, rot);
    gl.uniform2f(u.taille, w, h); gl.uniform2f(u.centre, cx, cy); gl.uniform1f(u.echelle, d); gl.uniform1f(u.rayon, ray);
    gl.uniform1f(u.haut, e.produit.haut); gl.uniform1f(u.temps, e.temps); gl.uniform1f(u.chaleur, rond ? e.chaleur : e.chaleur * .4);
    gl.uniform4f(u.appui, e.ax, e.ay, e.creux, e.onde); gl.uniform1f(u.opacite, Math.min(1, en * 3));
    gl.uniform3f(u.lum, (e.llx - cx) / ray * .9, -(e.lly - cy) / ray * .9, 1.25);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // l'ombre fuit la lumière : une large et douce, une de contact
    const borne = (v, m) => Math.max(-m, Math.min(m, v));
    gl.uniform2f(u.porte, borne((cx - e.llx) / ray * .2, .3) + e.lever * .04, -.1 - borne(Math.max(0, cy - e.lly) / ray * .06, .12) - e.lever * .08);
    for (const o of [1, 2]) { gl.uniform1f(u.ombre, o); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0); }
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LEQUAL);
    gl.uniform1f(u.ombre, 0); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
    gl.disable(gl.DEPTH_TEST);

    gl.useProgram(fumee.p); gl.bindVertexArray(vide);
    gl.uniform2f(fumee.u.taille, w, h); gl.uniform2f(fumee.u.centre, cx, cy); gl.uniform1f(fumee.u.echelle, d); gl.uniform1f(fumee.u.rayon, e.rayon);
    gl.uniform1f(fumee.u.temps, e.temps); gl.uniform1f(fumee.u.force, (.46 + .3 * e.chaleur + e.bouffee * .7) * en * (1 - so)); gl.uniform2f(fumee.u.vent, e.ventx, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Position du doigt ramenée dans le repère du plat (approximation plane)
  function surPlat(px, py) {
    const x = (px - e.centre[0]) / (e.rayon * e.produit.taille), y = -(py - e.centre[1]) / (e.rayon * e.produit.taille);
    const det = R[0] * R[4] - R[1] * R[3];
    return [(x * R[4] - y * R[1]) / det, (y * R[0] - x * R[3]) / det];
  }
  const relancer = () => { if (!e.boucle && e.actif && e.visible) { e.dernier = performance.now(); e.boucle = requestAnimationFrame(image); } };

  const api = {
    etat: e, charger, mesurer, pret,
    async montrer(produit, direct) {
      const tex = await charger(produit.id);
      if (!e.tex || direct) Object.assign(e, { produit, tex, entree: direct ? 1 : 0, chaleur: 1, bouffee: direct ? 0 : 1.5 });
      else if (e.produit !== produit || attente) attente = { produit, tex };
      if (direct) { mesurer(); dessiner(); }
    },
    viser(px, py) { e.lx = px; e.ly = py; e.cx = Math.max(-1, Math.min(1, (px - e.centre[0]) / (e.W * .5))); e.cy = Math.max(-1, Math.min(1, (py - e.centre[1]) / (e.H * .5))); },
    incliner(x, y) { e.cx = x; e.cy = y; e.lx = e.centre[0] + x * e.rayon * 1.6; e.ly = e.centre[1] - e.rayon * .6 + y * e.rayon * 1.6; },
    dansPlat(px, py) { return e.produit && Math.hypot(px - e.centre[0], py - e.centre[1]) < e.rayon * 1.05; },
    appuyer(px, py) { [e.ax, e.ay] = surPlat(px, py); e.tenu = true; e.onde = 1; e.bouffee = Math.min(1.1, e.bouffee + .5); e.chaleur = Math.min(1, e.chaleur + .35); },
    tirer(dx) { const a = dx / e.rayon; if (e.produit.rond) { e.tour += a; e.vTour = a * 45; } else { e.lacet = Math.max(-.75, Math.min(.75, e.lacet + a * .9)); e.vLacet = 0; } },
    lacher() { e.tenu = false; e.vTour = Math.max(-9, Math.min(9, e.vTour)); },
    demarrer() { mesurer(); relancer(); },
    fixe(t) { mesurer(); e.temps = t; dessiner(); }
  };
  new ResizeObserver(() => { mesurer(); if (!e.boucle && e.tex) dessiner(); }).observe(toile);
  new IntersectionObserver(([x]) => { e.visible = x.isIntersecting; if (api.anime) relancer(); }).observe(toile);
  document.addEventListener('visibilitychange', () => { e.actif = !document.hidden; if (api.anime) relancer(); });
  toile.addEventListener('webglcontextlost', () => { e.actif = false; document.documentElement.classList.add('sans-relief'); });
  return api;
}
