// Orthographic ray/sphere intersection. The inverse camera rotation maps each
// visible surface normal to the corresponding pixel of the equirectangular image.
const vertex = `#version 300 es
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(p,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform vec2 size,center;
uniform float radius;
uniform sampler2D earth;
out vec4 color;
const float pi=3.14159265;
void main(){
 vec2 p=(gl_FragCoord.xy-size*.5)/radius;
 float d=length(p);
 if(d>1.0){
   float h=(d-1.)*radius;
   color=vec4(.12,.5,1.,.48*exp(-h/13.)+.17*exp(-h/45.));return;
 }
 float z=sqrt(max(0.,1.-dot(p,p)));
 float c=cos(center.y),s=sin(center.y);
 float lat=asin(clamp(z*s+p.y*c,-1.,1.));
 float lon=center.x+atan(p.x,z*c-p.y*s);
 vec2 uv=vec2(.5+lon/(2.*pi),.5-lat/pi);
 vec3 albedo=textureLod(earth,uv,max(0.,log2(float(textureSize(earth,0).x)/(6.283*radius)))).rgb;
 float light=dot(vec3(p,z),normalize(vec3(-.52,.43,.95)));
 float rim=pow(1.-z,3.);
 vec3 lit=albedo*(.62+.59*max(0.,light))+vec3(.008,.035,.085);
 lit+=vec3(.10,.42,.95)*rim+vec3(.5,.74,1.)*pow(1.-z,12.);
 color=vec4(lit,1.);
}`;

export async function surface(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
  });
  if (!gl) return null;
  const image = new Image();
  image.src = "./earth.jpg";
  await image.decode();
  const program = gl.createProgram()!;
  for (const [mode, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(mode)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? "Shader error");
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error("Could not link globe shader");
  gl.useProgram(program);
  const max = Math.min(
    gl.getParameter(gl.MAX_TEXTURE_SIZE),
    innerWidth <= 720 ? 4096 : 8192,
  );
  const source =
    image.width > max
      ? await createImageBitmap(image, {
          resizeWidth: max,
          resizeHeight: max / 2,
        })
      : image;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  if (source instanceof ImageBitmap) source.close();
  gl.generateMipmap(gl.TEXTURE_2D);
  if (gl.getError() !== gl.NO_ERROR) throw Error("Earth texture unavailable");
  const size = gl.getUniformLocation(program, "size"),
    center = gl.getUniformLocation(program, "center"),
    rad = gl.getUniformLocation(program, "radius");
  return (lng: number, lat: number, r: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform2f(center, (lng * Math.PI) / 180, (lat * Math.PI) / 180);
    gl.uniform1f(rad, r);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
