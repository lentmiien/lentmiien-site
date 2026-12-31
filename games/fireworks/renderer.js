'use strict';

const FireworksRenderer = (() => {
  const { clamp, random } = Hanabi;
  const stride = 9;
  const capacity = 118000;

  // Each instance is a capsule in screen space with a bright core and a soft halo.
  // A separate radial profile is used for billowing smoke and flash illumination.
  const vertex = `#version 300 es
    layout(location=0) in vec4 endpoints;
    layout(location=1) in vec4 radiance;
    layout(location=2) in float kind;
    uniform vec2 resolution;
    out vec2 local;
    flat out vec3 rgb;
    flat out float lengthPx;
    flat out float mode;
    void main() {
      vec2 start = endpoints.xy, delta = endpoints.zw - start;
      float radius = radiance.w;
      float len = length(delta);
      vec2 axis = len < .001 ? vec2(1, 0) : delta / len;
      float border = kind == 0. ? 3. : 1.;
      vec2 uv = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1);
      lengthPx = len / radius;
      local = mix(vec2(-border), vec2(lengthPx + border, border), uv);
      vec2 pixel = start + radius * mat2(axis, vec2(-axis.y, axis.x)) * local;
      gl_Position = vec4(pixel / resolution * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
      rgb = radiance.rgb;
      mode = kind;
    }`;

  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D clouds;
    in vec2 local;
    flat in vec3 rgb;
    flat in float lengthPx;
    flat in float mode;
    out vec4 result;
    void main() {
      vec2 q = vec2(local.x - clamp(local.x, 0., lengthPx), local.y);
      float r2 = dot(q, q);
      float a;
      if (mode == 0.) {
        a = exp2(-2.4*r2) + .145*exp2(-.52*r2);
      } else if (mode < 0.) {
        a = exp2(-7.*r2) * max(0., 1.-r2);
      } else {
        vec2 uv = q*.37 + vec2(mode, mode*.349);
        float f = texture(clouds, uv).r;
        float falloff = max(0., 1. - r2 + (f-.5)*.74);
        a = f*f*falloff*falloff;
      }
      result = vec4(rgb * a, 1.);
    }`;

  const screen = `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
      gl_Position = vec4(uv*2.-1., 0., 1.);
    }`;

  const atmospherePass = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D mist;
    out vec4 result;
    void main() {
      result = texture(mist, uv);
    }`;

  const composite = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform sampler2D sky;
    uniform sampler2D clouds;
    uniform float time;
    uniform float lod;
    out vec4 result;
    void main() {
      vec3 c;
      if (uv.y >= .22) {
        c = textureLod(sky, uv, 0.).rgb;
        c += textureLod(sky, uv, lod).rgb * .54;
        c += textureLod(sky, uv, lod+2.2).rgb * .46;
      } else {
        // Integrate the light scattered by rough water across a vertical strip.
        float d = (.22 - uv.y)/.22;
        vec2 p = vec2(uv.x*3.3, sqrt(d+.04)*7.);
        float wave = textureLod(clouds, p + vec2(.016, -.11)*time, .28).r;
        float chop = textureLod(clouds, p*vec2(4.8, 2.2) + vec2(-.053,.18)*time, .0).r;
        float w = .42*wave + .58*chop;
        float fine = textureLod(clouds, p*vec2(11., 5.1) + time*.29, .0).r;
        float x = uv.x + (w-.5)*(.08+.21*d);
        float y = .22 + d*1.66 + (chop-.5)*.55;
        vec2 mirror = vec2(uv.x + (fine-.5)*(.006+.064*d), .44-uv.y+(wave-.5)*(.024+.25*d));
        c = textureLod(sky, mirror, max(.5, lod-.8)).rgb * 1.36;
        for (int i = 0; i < 9; ++i) {
          float k = (float(i) + wave)/9.;
          float v = .22 + k*.76;
          float weight = 1./(1.+30.*(v-y)*(v-y));
          c += textureLod(sky, vec2(x+(k-.5)*(wave-.5)*.13, v), lod+1.15).rgb * weight;
        }
        c *= (.038 + 3.7*pow(max(.0, w+.28*fine-.48), 1.65)) * smoothstep(0., .027, d);
      }
      result = vec4(c, 1.);
    }`;

  function noiseMap() {
    const size = 256;
    const field = new Float32Array(size * size);
    for (let n = 8; n <= size; n *= 2) {
      const grid = Float32Array.from({ length: n * n }, () => Math.random() - .5);
      const weight = .83 * (8 / n) ** .44;
      for (let y = 0; y < size; ++y) {
        const j = y * n / size, row = Math.floor(j), v = j - row, next = (row + 1) % n;
        for (let x = 0; x < size; ++x) {
          const i = x * n / size, col = Math.floor(i), u = i - col, right = (col + 1) % n;
          const a = grid[row * n + col] * (1 - u) + grid[row * n + right] * u;
          const b = grid[next * n + col] * (1 - u) + grid[next * n + right] * u;
          field[y * size + x] += (a * (1 - v) + b * v) * weight;
        }
      }
    }
    return Uint8Array.from(field, f => clamp(128 + 220 * f, 0, 255));
  }

  function webGL(gl) {
    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(p, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      gl.useProgram(p);
      gl.uniform1i(gl.getUniformLocation(p, 'clouds'), 1);
      return p;
    };
    const draw = program(vertex, fragment);
    const upsample = program(screen, atmospherePass);
    const finish = program(screen, composite);
    const resolution = gl.getUniformLocation(draw, 'resolution');
    const time = gl.getUniformLocation(finish, 'time');
    const lod = gl.getUniformLocation(finish, 'lod');
    const buffer = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    // One indexed batch, avoiding a separate tiny instance per spark on CPU drivers.
    const indices = new Uint32Array(6 * capacity);
    for (let i = 0; i < capacity; i++) {
      const v = i * 4;
      indices.set([v, v+1, v+2, v+2, v+1, v+3], i * 6);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    const vertices = new Float32Array(capacity * stride * 4);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
    function batch(data, start, end) {
      let v = 0;
      for (let i = start; i < end; i += stride) {
        for (let corner = 0; corner < 4; corner++) {
          for (let j = 0; j < stride; j++) vertices[v++] = data[i+j];
        }
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices, 0, v);
      gl.enable(gl.BLEND);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, 6 * (end - start) / stride, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 1 : 4, gl.FLOAT, false, stride * 4, i * 16);

    }
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noiseMap());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    const mist = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, mist);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const atmosphere = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, atmosphere);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mist, 0);
    const target = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.blendFunc(gl.ONE, gl.ONE);
    let w = 0, h = 0, mw = 0, mh = 0;
    return (data, count, camera, t, smoke) => {
      if (w !== gl.canvas.width || h !== gl.canvas.height) {
        w = gl.canvas.width;
        h = gl.canvas.height;
        mw = Math.ceil(w / 3);
        mh = Math.ceil(h / 3);
        gl.bindTexture(gl.TEXTURE_2D, mist);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindTexture(gl.TEXTURE_2D, target);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
      gl.useProgram(draw);
      gl.uniform2f(resolution, camera.width, camera.height);
      if (smoke) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, atmosphere);
        gl.viewport(0, 0, mw, mh);
        gl.clear(gl.COLOR_BUFFER_BIT);
        batch(data, 0, smoke);
      }
      // Sparks add light. Always erase the previous frame independently of smoke.
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (smoke) {
        gl.useProgram(upsample);
        gl.bindTexture(gl.TEXTURE_2D, mist);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, target);
        gl.useProgram(draw);
      }
      if (count > smoke) batch(data, smoke, count);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(finish);
      gl.uniform1f(time, t);
      gl.uniform1f(lod, Math.max(1.6, Math.log2(h / 180)));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // Keep the same simulation when GPU acceleration is unavailable.
  function software(ctx) {
    const light = document.createElement('canvas');
    const blur = light.getContext('2d');
    return (data, count, camera, t) => {
      const { width, height, horizon } = camera;
      ctx.resetTransform();
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < count; i += stride) {
        const x = data[i], y = data[i + 1], r = data[i + 7], mode = data[i + 8];
        const color = 'rgb(' + Math.round(data[i+4] * 255) + ',' + Math.round(data[i+5] * 255) + ',' + Math.round(data[i+6] * 255) + ')';
        if (mode) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, color);
          g.addColorStop(1, 'black');
          ctx.globalAlpha = mode > 0 ? .23 : .58;
          ctx.fillStyle = g;
          ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
          ctx.globalAlpha = 1;
        } else {
          ctx.lineWidth = r * 1.53;
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(data[i+2] + .015, data[i+3]);
          ctx.stroke();
        }
      }
      // Downsample once for both the broad halo and the reflection strips.
      if (light.width !== Math.ceil(width / 3) || light.height !== Math.ceil(height / 3)) {
        light.width = Math.ceil(width / 3);
        light.height = Math.ceil(height / 3);
      }
      blur.clearRect(0, 0, light.width, light.height);
      blur.filter = 'blur(1.3px)';
      blur.drawImage(ctx.canvas, 0, 0, light.width, light.height);
      ctx.drawImage(light, 0, 0, width, height);
      for (let i = 0; i < height - horizon; i += 2) {
        const ripple = Math.sin(i * 82.81 + t * 3) * Math.cos(i * 41.73 - t);
        const shift = ripple * (4 + i * .18);
        ctx.globalAlpha = .37 + .31 * ripple;
        ctx.drawImage(light, 0, (horizon - i * 3.26) / 3, light.width, 3, shift, horizon + i, width, 1.5);
      }
      ctx.globalAlpha = 1;
    };
  }

  return class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
      this.gpu = !!gl;
      this.render = gl ? webGL(gl) : software(canvas.getContext('2d'));
      this.data = new Float32Array(stride * capacity);
      this.sky = Array.from({ length: 510 }, () => [Math.random(), Math.random() * .57, random(.23, .83), Math.random()]);
    }

    add(x, y, x2, y2, r, g, b, width, kind = 0) {
      let i = this.count;
      const data = this.data;
      if (i >= data.length) return;
      data[i++] = x;
      data[i++] = y;
      data[i++] = x2;
      data[i++] = y2;
      data[i++] = r;
      data[i++] = g;
      data[i++] = b;
      data[i++] = width;
      data[i++] = kind;
      this.count = i;
    }

    glow(x, y, radius, color, power, mode = -1) {
      this.add(x, y, x, y, color[0] * power, color[1] * power, color[2] * power, radius, mode);
    }

    body(p, show, rocket) {
      const c = show.camera;
      c.project(p.x, p.y, p.z);
      const x = c.x, y = c.y;
      if (c.depth < 42 || x < -c.width || x > c.width * 2 || y < -c.height) return;
      const u = p.age / p.life;
      const scale = clamp(c.k * .49 * Math.min(1, .53 + p.size * .61), .61, 1.75);
      let fade = rocket ? 1 : Math.min(1, (1 - u) * 4.6);
      if (p.ghost) {
        // A dark interval separates the two compositions in a ghost star.
        fade *= clamp((Math.abs(u - .49) - .11) * 13, 0, 1);
        if (!fade) return;
      }
      const flicker = Math.sin(p.seed + p.age * 29);
      const strobe = p.strobe && u > .47 ? .19 + .81 * Math.max(0, Math.sin(p.age * 24 + p.seed)) : 1;
      const heat = (1 + flicker * .22) * fade * strobe;
      const change = !rocket && p.end ? clamp((u - .48) * 7, 0, 1) : 0;
      const a = p.color, b = p.end || a;
      const r = a[0] + (b[0] - a[0]) * change;
      const g = a[1] + (b[1] - a[1]) * change;
      const blue = a[2] + (b[2] - a[2]) * change;
      const radius = Math.max(.49, p.width * scale * (.68 + .32 * heat));
      // Trace the exact arc backwards. The newest part is a short exposure streak.
      const length = Math.min(p.trail, p.age);
      const count = Math.min(this.gpu ? 14 : 7, Math.ceil(length * 13 * show.density) + 1);
      const fall = 9.81 / p.drag;
      let lastX = x, lastY = y;
      for (let j = 0; j <= count; ++j) {
        const back = Math.min(.027, length) + Math.max(0, length - .027) * j / count;
        const s = p.age + p.drag;
        const f = p.willow ? -back * s / (s - back) : -Math.expm1(back * p.drag) / p.drag;
        const dy = p.willow ? (p.vy + 3.27 * s) * f + 3.27 * (s - back / 2) * back
          : (p.vy + fall) * f + fall * back;
        c.project(p.x + (p.vx - show.wind) * f - show.wind * back, p.y + dy, p.z + p.vz * f);
        if (!j) {
          const light = heat * (p.willow ? 1.31 : 2.18);
          this.add(x, y, c.x, c.y, r * light, g * light, blue * light, radius);
          this.add(x, y, x, y, (r + .45) * heat, (g + .45) * heat, (blue + .45) * heat, radius * .84);
          if (this.gpu) this.add(x, y, x, y, r * heat * .145, g * heat * .145, blue * heat * .145, radius * 4.4);
        } else {
          const q = back / p.trail;
          const light = (.93 - .34 * u) * (1 - q) ** (p.willow ? .92 : 1.34) * fade * (p.palm ? 1.14 : p.willow ? 1.03 : .72);
          const tail = p.tail;
          this.add(lastX, lastY, c.x, c.y, tail[0] * light, tail[1] * light * (1 - q * .46), tail[2] * light * (1 - q * .8), Math.max(.48, radius * (.73 - .46 * q)));
        }
        lastX = c.x;
        lastY = c.y;
      }
    }

    draw(show) {
      this.count = 0;
      const c = show.camera;
      for (const p of show.smoke) {
        c.project(p.x, p.y, p.z);
        const k = (1 - p.age / p.life) ** 2 * Math.min(1, 3.9 / Math.max(1, show.lights.length));
        if (k < .035) continue;
        let r = .013, g = .017, b = .027;
        for (const l of show.lights) {
          const d2 = (l.x - p.x) ** 2 + (l.y - p.y) ** 2 + (l.z - p.z) ** 2;
          const power = (.064 * (1 - l.age / l.life) + .31 * Math.exp(-l.age * 8)) / (1 + d2 / (l.radius ** 2 * .46));
          r += power * (.34 + l.color[0]);
          g += power * (.34 + l.color[1]);
          b += power * (.34 + l.color[2]);
        }
        const size = (p.size * (1.1 + p.age * .27) + 1.7 * p.age) * c.k;
        this.add(c.x, c.y, c.x, c.y, r * k, g * k, b * k, size, p.seed + 1);
      }
      for (const l of show.lights) {
        c.project(l.x, l.y, l.z);
        this.glow(c.x, c.y, l.radius * c.k * 2.3, l.color, .083 * (1 - l.age / l.life));
      }
      for (const p of show.flashes) {
        c.project(p.x, p.y, p.z);
        const heat = (1 - p.age / p.life) ** 3;
        const size = p.size * c.k;
        this.glow(c.x, c.y, size * 1.7, p.color, heat * .47);
        this.glow(c.x, c.y, size * .39, p.color, heat * 2.6);
      }
      const smoke = this.count;
      for (const [u, v, r, phase] of this.sky) {
        const x = u * c.width;
        const y = v * c.height;
        const f = phase * (.22 + .09 * Math.sin(phase * 121 + show.time)) * (1 - v);
        this.add(x, y, x, y, f * .8, f * .87, f, r);
      }
      for (const p of show.rockets) this.body(p, show, true);
      for (const p of show.stars) this.body(p, show, false);
      for (const d of show.dust) {
        if (d.age >= d.life || d.y <= 0) continue;
        c.project(d.x, d.y, d.z);
        const u = d.age / d.life;
        const heat = d.hot * (1 - u) * (.74 + .46 * Math.sin(d.seed + d.age * 39));
        if (heat < .06) continue;
        const f = .017 * c.k;
        this.add(c.x, c.y, c.x - d.vx * f, c.y + d.vy * f, heat * d.color[0],
          heat * d.color[1] * (1 - u * .8), heat * d.color[2] * (1 - u), clamp(c.k * .43, .54, 1.2));
      }
      this.render(this.data, this.count, c, show.time, smoke);
    }
  };
})();
