struct Camera {
 center: vec2f,
 scale: vec2f,
 axis: vec2f,
 tilt: vec2f
}
@group(0) @binding(0) var<uniform> camera: Camera;
struct Output {
 @builtin(position) position: vec4f,
 @location(0) light: f32,
 @location(1) altitude: f32,
 @location(2) visibility: f32
}
@vertex fn vertex(@location(0) sample:vec4f, @location(1) visibility:f32) -> Output {
 let d = sample.xy - camera.center;
 let east = dot(d,camera.axis);
 let south = dot(d,vec2f(-camera.axis.y,camera.axis.x));
 let height = max(0.,sample.z) * 0.012;
 let y = south*camera.tilt.x - height*camera.tilt.y;
 let depth = 0.5 - (south*camera.tilt.y + height*camera.tilt.x)/4096.;
 return Output(vec4f(vec2f(east,y)*camera.scale,depth,1.),sample.w,sample.z,visibility);
}
@fragment fn fragment(o:Output)->@location(0) vec4f {
 let sea=vec3f(0.66,0.815,0.89);
 let stone=vec3f(0.89,0.896,0.874) + (o.light-0.54)*vec3f(0.21,0.19,0.165);
 let snow=mix(stone,vec3f(0.99,0.99,1.),smoothstep(3100.,5400.,o.altitude)*0.65);
 let terrain=mix(sea,snow,smoothstep(-1.,2.,o.altitude));
 let color=mix(terrain,vec3f(1.),(1.-o.visibility)*0.68);
 return vec4f(color*o.visibility,o.visibility);
}
