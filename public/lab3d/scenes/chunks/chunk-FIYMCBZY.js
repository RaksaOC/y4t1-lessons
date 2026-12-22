import{$ as Xe,A as be,B as ke,C as H,E as Te,F as Re,H as Ne,I as Fe,J as Ve,K as _e,M as He,P as K,S as We,T as ze,U as ee,V as ue,Y as je,Z as qe,a as Be,b as Le,ba as Ye,ca as te,da as $e,ea as ne,fa as ie,h as Ce,ha as O,i as Ie,j as Oe,k as Ge,m,n as V,o as le,pa as fe,q as J,r as W,t as Q,u as Se,v as Z,w as ce,x as de,y as B,z as Me}from"./chunk-D6VZJULP.js";var Je=398600.4418,j=6371,ot=72921159e-12,ct=2*Math.PI/ot,dt=Math.PI/180;function ut({hp:r,ha:e,h:n,e:i=0,i:t=0,raan:l=0,argp:a=0,m0:s=0}){let c;if(n!=null)c=j+n;else{let p=j+r,g=j+(e??r);c=(p+g)/2,i=(g-p)/(g+p)}let u=Math.sqrt(Je/(c*c*c)),d=Math.cos(t),f=Math.sin(t),v=Math.cos(l),S=Math.sin(l),M=Math.cos(a),b=Math.sin(a),T=[v*M-S*b*d,S*M+v*b*d,b*f],R=[-v*b-S*M*d,-S*b+v*M*d,M*f],_={a:c,e:i,i:t,raan:l,argp:a,m0:s,n:u,T:2*Math.PI/u,P:T,Q:R};return _.at=(p,g=new m)=>{let o=s+u*p,h=i<.8?o:Math.PI;for(let k=0;k<12;k++){let D=(h-i*Math.sin(h)-o)/(1-i*Math.cos(h));if(h-=D,Math.abs(D)<1e-10)break}let w=c*(Math.cos(h)-i),C=c*Math.sqrt(1-i*i)*Math.sin(h),I=T[0]*w+R[0]*C,oe=T[1]*w+R[1]*C,Y=T[2]*w+R[2]*C;return g.set(I/j,Y/j,-oe/j)},_.speed=p=>Math.sqrt(Je*(2/p-1/c)),_.loop=(p=256)=>{let g=[];for(let o=0;o<=p;o++)g.push(_.at(o/p*_.T));return g},_}function ft(r,e){let n=Math.atan2(-r.z,r.x)-e,i=r.length();return{lat:Math.asin(r.y/i),lon:Math.atan2(Math.sin(n),Math.cos(n)),r:i}}function pe(r,e,n=1,i=new m){return i.set(n*Math.cos(r)*Math.cos(e),n*Math.sin(r),-n*Math.cos(r)*Math.sin(e))}function pt(r=0,e=0){return pe(r,e,1)}function ht(r){let e=Math.floor(r/86400),n=r-e*86400,i=Math.floor(n/3600),t=Math.floor(n%3600/60);return`Day ${e+1}, ${String(i).padStart(2,"0")}:${String(t).padStart(2,"0")}`}var Qe=new Q,he=new m,q=class extends Ye{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry";let e=[-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],n=[-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],i=[0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5];this.setIndex(i),this.setAttribute("position",new Z(e,3)),this.setAttribute("uv",new Z(n,2))}applyMatrix4(e){let n=this.attributes.instanceStart,i=this.attributes.instanceEnd;return n!==void 0&&(n.applyMatrix4(e),i.applyMatrix4(e),n.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let n;e instanceof Float32Array?n=e:Array.isArray(e)&&(n=new Float32Array(e));let i=this.attributes.instanceStart;if(i!==void 0&&i.count===n.length/6)i.data.array=n,i.data.needsUpdate=!0;else{let t=new te(n,6,1);this.setAttribute("instanceStart",new B(t,3,0)),this.setAttribute("instanceEnd",new B(t,3,3))}return this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let n;e instanceof Float32Array?n=e:Array.isArray(e)&&(n=new Float32Array(e));let i=this.attributes.instanceColorStart;if(i!==void 0&&i.count===n.length/6)i.data.array=n,i.data.needsUpdate=!0;else{let t=new te(n,6,1);this.setAttribute("instanceColorStart",new B(t,3,0)),this.setAttribute("instanceColorEnd",new B(t,3,3))}return this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new We(e.geometry)),this}fromLineSegments(e){let n=e.geometry;return this.setPositions(n.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Q);let e=this.attributes.instanceStart,n=this.attributes.instanceEnd;e!==void 0&&n!==void 0&&(this.boundingBox.setFromBufferAttribute(e),Qe.setFromBufferAttribute(n),this.boundingBox.union(Qe))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ce),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,n=this.attributes.instanceEnd;if(e!==void 0&&n!==void 0){let i=this.boundingSphere.center;this.boundingBox.getCenter(i);let t=0;for(let l=0,a=e.count;l<a;l++)he.fromBufferAttribute(e,l),t=Math.max(t,i.distanceToSquared(he)),he.fromBufferAttribute(n,l),t=Math.max(t,i.distanceToSquared(he));this.boundingSphere.radius=Math.sqrt(t),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}};ne.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new Ge},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}};ie.line={uniforms:ze.merge([ne.common,ne.fog,ne.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = perspective ? normalize( mix( start.xyz, end.xyz, 0.5 ) ) : vec3( 0.0, 0.0, - 1.0 );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;

				// only shift the depth of vertices in front of the camera (#35137)
				if ( clip.w > 0.0 ) clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				float len;

				if ( isOrthographic ) {

					// View rays are parallel to the z axis so the distance reduces to camera-space XY
					vec2 lineDir = worldEnd.xy - worldStart.xy;
					float t = clamp( dot( worldPos.xy - worldStart.xy, lineDir ) / dot( lineDir, lineDir ), 0.0, 1.0 );
					len = length( worldStart.xy + lineDir * t - worldPos.xy );

				} else {

					// Find the closest points on the view ray and the line segment
					vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
					vec3 lineDir = worldEnd - worldStart;
					vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

					vec3 p1 = worldStart + lineDir * params.x;
					vec3 p2 = rayEnd * params.y;
					vec3 delta = p1 - p2;
					len = length( delta );

				}

				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};var L=class extends ee{constructor(e){super({type:"LineMaterial",uniforms:ze.clone(ie.line.uniforms),vertexShader:ie.line.vertexShader,fragmentShader:ie.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return"WORLD_UNITS"in this.defines}set worldUnits(e){e===!0!==this.worldUnits&&(this.needsUpdate=!0),e===!0?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return"USE_DASH"in this.defines}set dashed(e){e===!0!==this.dashed&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH="":delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return"USE_ALPHA_TO_COVERAGE"in this.defines}set alphaToCoverage(e){this.defines&&(e===!0!==this.alphaToCoverage&&(this.needsUpdate=!0),e===!0?this.defines.USE_ALPHA_TO_COVERAGE="":delete this.defines.USE_ALPHA_TO_COVERAGE)}};var Ae=new V,Ze=new m,Ke=new m,y=new V,E=new V,z=new V,Ue=new m,De=new le,x=new $e,et=new m,me=new Q,ve=new ce,A=new V,U,G;function tt(r,e,n){return A.set(0,0,-e,1).applyMatrix4(r.projectionMatrix),A.multiplyScalar(1/A.w),A.x=G/n.width,A.y=G/n.height,A.applyMatrix4(r.projectionMatrixInverse),A.multiplyScalar(1/A.w),Math.abs(Math.max(A.x,A.y))}function rt(r,e){let n=r.matrixWorld,i=r.geometry,t=i.attributes.instanceStart,l=i.attributes.instanceEnd,a=Math.min(i.instanceCount,t.count);for(let s=0,c=a;s<c;s++){x.start.fromBufferAttribute(t,s),x.end.fromBufferAttribute(l,s),x.applyMatrix4(n);let u=new m,d=new m;U.distanceSqToSegment(x.start,x.end,d,u),d.distanceTo(u)<G*.5&&e.push({point:d,pointOnLine:u,distance:U.origin.distanceTo(d),object:r,face:null,faceIndex:s,uv:null,uv1:null})}}function at(r,e,n){let i=e.projectionMatrix,l=r.material.resolution,a=r.matrixWorld,s=r.geometry,c=s.attributes.instanceStart,u=s.attributes.instanceEnd,d=Math.min(s.instanceCount,c.count),f=-e.near;U.at(1,z),z.w=1,z.applyMatrix4(e.matrixWorldInverse),z.applyMatrix4(i),z.multiplyScalar(1/z.w),z.x*=l.x/2,z.y*=l.y/2,z.z=0,Ue.copy(z),De.multiplyMatrices(e.matrixWorldInverse,a);for(let v=0,S=d;v<S;v++){if(y.fromBufferAttribute(c,v),E.fromBufferAttribute(u,v),y.w=1,E.w=1,y.applyMatrix4(De),E.applyMatrix4(De),y.z>f&&E.z>f)continue;if(y.z>f){let p=y.z-E.z,g=(y.z-f)/p;y.lerp(E,g)}else if(E.z>f){let p=E.z-y.z,g=(E.z-f)/p;E.lerp(y,g)}y.applyMatrix4(i),E.applyMatrix4(i),y.multiplyScalar(1/y.w),E.multiplyScalar(1/E.w),y.x*=l.x/2,y.y*=l.y/2,E.x*=l.x/2,E.y*=l.y/2,x.start.copy(y),x.start.z=0,x.end.copy(E),x.end.z=0;let b=x.closestPointToPointParameter(Ue,!0);x.at(b,et);let T=Oe.lerp(y.z,E.z,b),R=T>=-1&&T<=1,_=Ue.distanceTo(et)<G*.5;if(R&&_){x.start.fromBufferAttribute(c,v),x.end.fromBufferAttribute(u,v),x.start.applyMatrix4(a),x.end.applyMatrix4(a);let p=new m,g=new m;U.distanceSqToSegment(x.start,x.end,g,p),n.push({point:g,pointOnLine:p,distance:U.origin.distanceTo(g),object:r,face:null,faceIndex:v,uv:null,uv1:null})}}}var ge=class extends H{constructor(e=new q,n=new L({color:Math.random()*16777215})){super(e,n),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){let e=this.geometry,n=e.attributes.instanceStart,i=e.attributes.instanceEnd,t=new Float32Array(2*n.count);for(let a=0,s=0,c=n.count;a<c;a++,s+=2)Ze.fromBufferAttribute(n,a),Ke.fromBufferAttribute(i,a),t[s]=s===0?0:t[s-1],t[s+1]=t[s]+Ze.distanceTo(Ke);let l=e.attributes.instanceDistanceStart;if(l!==void 0&&l.count===n.count)l.data.array=t,l.data.needsUpdate=!0;else{let a=new te(t,2,1);e.setAttribute("instanceDistanceStart",new B(a,1,0)),e.setAttribute("instanceDistanceEnd",new B(a,1,1))}return this}raycast(e,n){let i=this.material.worldUnits,t=e.camera;if(t===null&&!i&&console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.'),i===!1&&(this.material.resolution.x===0||this.material.resolution.y===0))return;let l=e.params.Line2!==void 0&&e.params.Line2.threshold||0;U=e.ray;let a=this.matrixWorld,s=this.geometry,c=this.material;G=c.linewidth+l,s.boundingSphere===null&&s.computeBoundingSphere(),ve.copy(s.boundingSphere).applyMatrix4(a);let u;if(i)u=G*.5;else{let f=Math.max(t.near,ve.distanceToPoint(U.origin));u=tt(t,f,c.resolution)}if(ve.radius+=u,U.intersectsSphere(ve)===!1)return;s.boundingBox===null&&s.computeBoundingBox(),me.copy(s.boundingBox).applyMatrix4(a);let d;if(i)d=G*.5;else{let f=Math.max(t.near,me.distanceToPoint(U.origin));d=tt(t,f,c.resolution)}me.expandByScalar(d),U.intersectsBox(me)!==!1&&(i?rt(this,n):at(this,t,n))}onBeforeRender(e){let n=this.material.uniforms;n&&n.resolution&&(e.getViewport(Ae),this.material.uniforms.resolution.value.set(Ae.z,Ae.w))}};var X=class extends q{constructor(){super(),this.isLineGeometry=!0,this.type="LineGeometry"}setPositions(e){let n=e.length-3,i=new Float32Array(2*n);for(let t=0;t<n;t+=3)i[2*t]=e[t],i[2*t+1]=e[t+1],i[2*t+2]=e[t+2],i[2*t+3]=e[t+3],i[2*t+4]=e[t+4],i[2*t+5]=e[t+5];return super.setPositions(i),this}setColors(e){let n=e.length-3,i=new Float32Array(2*n);for(let t=0;t<n;t+=3)i[2*t]=e[t],i[2*t+1]=e[t+1],i[2*t+2]=e[t+2],i[2*t+3]=e[t+3],i[2*t+4]=e[t+4],i[2*t+5]=e[t+5];return super.setColors(i),this}setFromPoints(e){let n=e.length-1,i=new Float32Array(6*n);for(let t=0;t<n;t++)i[6*t]=e[t].x,i[6*t+1]=e[t].y,i[6*t+2]=e[t].z||0,i[6*t+3]=e[t+1].x,i[6*t+4]=e[t+1].y,i[6*t+5]=e[t+1].z||0;return super.setPositions(i),this}fromLine(e){let n=e.geometry;return this.setPositions(n.attributes.position.array),this}};var we=class extends ge{constructor(e=new X,n=new L({color:Math.random()*16777215})){super(e,n),this.isLine2=!0,this.type="Line2"}};var st=new URL("assets/3d/land.png",document.baseURI).href;function It(r,e={}){let{scene:n}=r,i=new J;n.add(i);let t=new je().load(st,()=>{t.needsUpdate=!0});t.anisotropy=Math.min(8,r.renderer.capabilities.getMaxAnisotropy()),t.colorSpace=Ce;let l={land:{value:t},sun:{value:new m(1,0,0)},camPos:{value:new m},sea:{value:new W},ground:{value:new W},night:{value:new W},rim:{value:new W},nightMix:{value:.6},dayNight:{value:e.dayNight===!1?0:1}},a=new H(new K(1,128,96),new ee({uniforms:l,vertexShader:`varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`uniform sampler2D land; uniform vec3 sun, camPos, sea, ground, night, rim; uniform float nightMix, dayNight;
        varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main(){
          float l = texture2D(land, vUv).r;
          vec3 n = normalize(vN);
          float d = dot(n, sun);
          float day = mix(1.0, smoothstep(-0.06, 0.10, d), dayNight);
          vec3 base = mix(sea, ground, l);
          vec3 c = mix(mix(base, night, nightMix), base * mix(1.0, 0.84 + 0.16 * clamp(d, 0.0, 1.0), dayNight), day);
          float f = pow(1.0 - clamp(dot(n, normalize(camPos - vP)), 0.0, 1.0), 3.0);
          c = mix(c, rim, f * mix(0.12, 0.55, day));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`}));i.add(a),r.spheres.push({center:new m,r:1});let s=new Te({transparent:!0,opacity:.32,depthWrite:!1}),c=new Te({transparent:!0,opacity:.6,depthWrite:!1}),u=new J,d=(o,h)=>u.add(new Re(new de().setFromPoints(o),h));for(let o=-60;o<=60;o+=30){let h=[];for(let w=0;w<=180;w++)h.push(pe(o*Math.PI/180,w/180*2*Math.PI,1.0015));d(h,o===0?c:s)}for(let o=0;o<360;o+=30){let h=[];for(let w=0;w<=90;w++)h.push(pe(-Math.PI/2+w/90*Math.PI,o*Math.PI/180,1.0015));d(h,s)}e.grid!==!1&&i.add(u);let f={glow:{value:new W},strength:{value:1}},v=new H(new K(1.06,64,48),new ee({uniforms:f,side:Be,transparent:!0,depthWrite:!1,vertexShader:"varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",fragmentShader:`uniform vec3 glow; uniform float strength; varying vec3 vN; varying vec3 vV;
        void main(){ float k = pow(clamp(0.72 + dot(vN, vV), 0.0, 1.0), 6.0) * strength; gl_FragColor = vec4(glow, k);
          #include <colorspace_fragment>
        }`}));n.add(v);let S=new Xe(16777215,2.4);n.add(S,new qe(16777215,4210752,.7));let M=new be(new Me({map:fe(),transparent:!0,depthWrite:!1,color:16765562}));M.scale.setScalar(e.sunSize||1.4),n.add(M);let b=e.sunDist||9,T=new de,R=[];for(let o=0;o<900;o++){let h=new m().randomDirection().multiplyScalar(60+Math.random()*30);R.push(h.x,h.y,h.z)}T.setAttribute("position",new Z(R,3));let _=new Fe(T,new Ne({size:.35,map:fe(),transparent:!0,depthWrite:!1,opacity:.55,color:16777215}));n.add(_),r.onTheme(o=>{_.visible=o.dark,l.sea.value.copy(O(O(o.bg,o.ink,o.dark?.09:.07),o.cool,o.dark?.1:.08)),l.ground.value.copy(O(o.bg,o.ink,o.dark?.36:.3)),l.night.value.copy(o.dark?O(o.bg,o.ink,.02):O(o.bg,o.ink,.62)),l.nightMix.value=o.dark?.78:.55,l.rim.value.copy(O(o.cool,o.ink,.25)),f.glow.value.copy(o.cool),f.strength.value=o.dark?.55:.35,s.color.copy(o.ink),c.color.copy(o.ink),s.opacity=o.dark?.16:.14,c.opacity=o.dark?.38:.3});let p=new m(1,0,0),g={fixed:i,globe:a,grid:u,sun:p,atmo:v,sunSprite:M,setSun(o){p.copy(o).normalize(),l.sun.value.copy(p),S.position.copy(p).multiplyScalar(10),M.position.copy(p).multiplyScalar(b)},setTurn(o){i.rotation.y=o},setDayNight(o){l.dayNight.value=o?1:0},sunlit:o=>o.dot(p)/o.length()>.02,overlay(o=1024,h=512){let w=document.createElement("canvas");w.width=o,w.height=h;let C=w.getContext("2d",{willReadFrequently:!1}),I=new Ve(w);I.colorSpace=Ie,I.anisotropy=4;let oe=new H(new K(1.003,128,96),new ke({map:I,transparent:!0,depthWrite:!1}));i.add(oe);let Y=document.createElement("canvas");Y.width=180,Y.height=90;let k=Y.getContext("2d",{willReadFrequently:!0}),D=!1;return{canvas:w,ctx:C,tex:I,mesh:oe,dot(P,re,ae,N,se=1,$=C){let ye=(re+Math.PI)/(2*Math.PI)*o,nt=(Math.PI/2-P)/Math.PI*h,Pe=ae/Math.PI*h,Ee=Math.min(o/2,Pe/Math.max(.04,Math.cos(P))),F=$;F.globalAlpha=se,F.fillStyle=N;for(let xe of[0,-o,o])ye+xe+Ee<0||ye+xe-Ee>o||(F.beginPath(),F.ellipse(ye+xe,nt,Ee,Pe,0,0,2*Math.PI),F.fill());F.globalAlpha=1,D=!0},layer(){let P=document.createElement("canvas");return P.width=o,P.height=h,P},touch(){D=!0},clear(){C.clearRect(0,0,o,h),D=!0},flush(){D&&(I.needsUpdate=!0,D=!1)},covered(){k.clearRect(0,0,180,90),k.drawImage(w,0,0,180,90);let P=k.getImageData(0,0,180,90).data,re=0,ae=0;for(let N=0;N<90;N++){let se=Math.cos(((N+.5)/90-.5)*Math.PI);for(let $=0;$<180;$++)ae+=se,P[(N*180+$)*4+3]>20&&(re+=se)}return re/ae}}},update(){l.camPos.value.copy(r.camera.position)}};return g.setSun(p),r.onFrame(()=>g.update()),g}function Ot(r=.05,e={}){let n=new J,i=new ue({color:14263361,metalness:.85,roughness:.35}),t=new ue({color:13225169,metalness:.6,roughness:.4}),l=new ue({color:1916815,metalness:.4,roughness:.3,emissive:662080,emissiveIntensity:.4}),a=new H(new _e(1,1.2,1),i);n.add(a);let s=new J,c=new H(new _e(2.6,.04,.9),l);c.position.x=1.9;let u=new H(new He(.04,.04,.6,8),t);if(u.rotation.z=Math.PI/2,u.position.x=.75,s.add(c,u),e.twoWings){let b=s.clone();b.rotation.y=Math.PI,n.add(b)}n.add(s);let d=new H(new He(.26,.3,.4,20),t);d.position.y=-.75,n.add(d);let f=new H(new K(.35,20,10,0,Math.PI*2,0,Math.PI/3),t);f.material.side=Le,f.position.set(0,.75,.2),f.rotation.x=Math.PI,n.add(f),n.scale.setScalar(r);let v=new m,S=new le,M=new m;return n.userData.aim=(b,T)=>{v.copy(b).normalize(),M.copy(T).projectOnPlane(v).normalize();let R=new m().crossVectors(v,M).normalize();S.makeBasis(R,v,M),n.quaternion.setFromRotationMatrix(S)},n}function Gt(r,e,n,i,t=1){let l=[],a=[];e.forEach((d,f)=>{let v=e[(f+1)%e.length],S=i(d,v);l.push(d.x,d.y,d.z),a.push(S.r,S.g,S.b)});let s=new X;s.setPositions(l),s.setColors(a);let c=r.trackRes(new L({color:16777215,linewidth:n,vertexColors:!0,transparent:t<1,opacity:t,worldUnits:!1})),u=new we(s,c);return u.computeLineDistances(),u}function kt(r,e,n=!1){let i=new be(new Me({map:fe(),color:e,transparent:!0,depthWrite:!1,opacity:.9,sizeAttenuation:!n}));return i.scale.setScalar(r),i}function Nt(r,e){let n=new Float32Array(r*3),i=new Float32Array(r*3),t=new de;t.setAttribute("position",new Se(n,3)),t.setAttribute("color",new Se(i,3)),t.setDrawRange(0,0);let l=new Re(t,e);l.frustumCulled=!1;let a=0;return{line:l,push(s,c){a===r&&(n.copyWithin(0,3),i.copyWithin(0,3),a--),n[a*3]=s.x,n[a*3+1]=s.y,n[a*3+2]=s.z,i[a*3]=c.r,i[a*3+1]=c.g,i[a*3+2]=c.b,a++,t.setDrawRange(0,a),t.attributes.position.needsUpdate=!0,t.attributes.color.needsUpdate=!0},clear(){a=0,t.setDrawRange(0,0)},get size(){return a}}}export{Je as a,j as b,ot as c,dt as d,ut as e,ft as f,pe as g,pt as h,ht as i,It as j,Ot as k,Gt as l,kt as m,Nt as n};
