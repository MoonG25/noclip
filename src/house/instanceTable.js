import * as T from 'three';

const columns=64;

// Static architectural pieces only. Each affine transform has a known last
// row (0,0,0,1), so its first three entries can carry the original linear
// RGB. No quantisation. A turn streams one 16-bit ID per visible piece.
export function instanceTable(renderer,count) {
  const caps=renderer.capabilities;
  if(!count || count>65536 || !caps.isWebGL2 || !caps.floatVertexTextures)return;
  const rows=Math.ceil(count/columns);
  const data=new Float32Array(rows*columns*16);
  const table=new T.DataTexture(data,columns*4,rows,T.RGBAFormat,T.FloatType);
  table.needsUpdate=true;
  const uniform={value:table};
  let cursor=0;

  function create(base,material,size) {
    const geo=new T.InstancedBufferGeometry();
    geo.index=base.index;
    for(const [name,attr] of Object.entries(base.attributes))geo.setAttribute(name,attr);
    geo.instanceCount=0;
    const ids=new T.InstancedBufferAttribute(new Uint16Array(size),1);
    geo.setAttribute('pieceId',ids);
    const customize=material.onBeforeCompile;
    const key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'/static-pieces';
    material.vertexColors=true;
    material.onBeforeCompile=function(shader,renderer){
      customize.call(this,shader,renderer);
      shader.uniforms.pieceTable=uniform;
      // Use the stock instancing chunks, including inverse scale correction
      // for normals. Supply the two locals instead of per-instance attributes.
      shader.vertexShader=`
        ${base.attributes.color?'':'#undef USE_COLOR'}
        #define USE_INSTANCING
        #define USE_INSTANCING_COLOR
        uniform highp sampler2D pieceTable;
        attribute float pieceId;
      `+shader.vertexShader.replace('void main() {',`
        void main() {
          int id=int(pieceId);
          ivec2 uv0=ivec2(4*(id % ${columns}), id / ${columns});
          vec4 a=texelFetch(pieceTable,uv0,0);
          vec4 b=texelFetch(pieceTable,uv0+ivec2(1,0),0);
          vec4 c=texelFetch(pieceTable,uv0+ivec2(2,0),0);
          vec4 d=texelFetch(pieceTable,uv0+ivec2(3,0),0);
          mat4 instanceMatrix=mat4(vec4(a.xyz,0.),vec4(b.xyz,0.),vec4(c.xyz,0.),d);
          vec3 instanceColor=vec3(a.w,b.w,c.w);
      `);
    };
    return new T.Mesh(geo,material);
  }
  function store(matrix,color){
    const offset=16*cursor;
    data.set(matrix,offset);
    data[offset+3]=color.r;
    data[offset+7]=color.g;
    data[offset+11]=color.b;
    return cursor++;
  }
  return {create,store,upload:()=>renderer.initTexture(table),dispose:()=>table.dispose()};
}
