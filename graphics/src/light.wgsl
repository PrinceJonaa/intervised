@group(0) @binding(0) var<uniform> u: vec4f;
struct Vertex { @builtin(position) pos:vec4f, @location(0) uv:vec2f };
@vertex fn vertex(@builtin(vertex_index) i:u32)->Vertex {
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return Vertex(vec4f(p*2.-1.,0.,1.),p);
}
// Fine interference lines along the perimeter leave the portrait center clear.
@fragment fn light(v:Vertex)->@location(0) vec4f {
 let p=v.uv;
 let t=u.x*.47;
 let q=p-vec2f(.5)+.08*(u.yz-.5);
 let radial=smoothstep(.24,.57,length(q));
 let edge=smoothstep(.26,.5,max(abs(q.x),abs(q.y)));
 let rim=min(radial*radial,edge);
 let a=p.y+.035*sin(6.*p.x+t)+.018*cos(11.*p.x-t);
 let b=abs(a-.045-.025*sin(t+3.*p.x));
 let ripple=.5+.5*cos(b*190.+t*3.);
 let thread=exp(-b*17.)*(.13+.56*pow(ripple,8.));
 let flare=exp(-18.*distance(p,vec2f(.5+.51*sin(t),.96)))*.56;
 let hue=mix(vec3f(.08,.52,1.),vec3f(1.,.62,.18),.5+.5*sin(t+p.x*4.));
 let arc=abs(length(q*vec2f(1.08,.94))-.57-.015*sin(t));
 let glint=.34*exp(-arc*260.)*smoothstep(.1,.55,q.x);
 let exposure=1.-exp(-(rim*(.13+thread)+flare+glint)*(1.+.48*u.w));
 return vec4f(hue*exposure,1.);
}
