// Diffuse probe bake for the exterior galleries. No renderer or third-party scene required.
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <atomic>
#include <algorithm>
#include <thread>
#include <vector>
#include <chrono>
using namespace std;
struct V{
 float x,y,z;
 float &operator[](int a){return a==0?x:a==1?y:z;}
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(float b)const{return{x*b,y*b,z*b};}
 V operator*(V b)const{return{x*b.x,y*b.y,z*b.z};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return{y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return *this*(1.f/sqrtf(max(1.e-22f,dot(*this))));}
};
struct Face{V a,b,c,c0;};
struct Triangle{V o,d1,d2,n,r,ctr;};
vector<Triangle> geom;
struct Ray{
 V o,d,inv;
 Ray(V p,V delta):o(p),d(delta),inv{1.f/delta.x,1.f/delta.y,1.f/delta.z}{}
};
struct Bbox{
 V mini{1e6f,1e6f,1e6f},maxi{-1e6f,-1e6f,-1e6f};
 void extend(V p){for(int i=0;i<3;i++){mini[i]=min(mini[i],p[i]);maxi[i]=max(maxi[i],p[i]);}}
 bool intersect(const Ray&r,float maxd)const{
   V a=(mini-r.o)*r.inv,b=(maxi-r.o)*r.inv;
   float hi=min(min(max(a.x,b.x),max(a.y,b.y)),min(maxd,max(a.z,b.z)));
   float lo=max(max(min(a.x,b.x),min(a.y,b.y)),max(.001f,min(a.z,b.z)));
   return lo<=hi;
 }
};
struct Node{Bbox box;int start=0,n=0,axis=0,children[2]={0,0};};
vector<Node> tree;
int split(int s,int e){
 int node=(int)tree.size();tree.emplace_back();Bbox mid,all;
 for(int i=s;i<e;i++){auto&t=geom[i];mid.extend(t.ctr);all.extend(t.o);all.extend(t.o+t.d1);all.extend(t.o+t.d2);}
 tree[node].box=all;
 if(e-s<=5){tree[node].start=s;tree[node].n=e-s;return node;}
 V dim=mid.maxi-mid.mini;
 int k=dim.x>dim.y?0:1;if(dim[k]<dim.z)k=2;
 int m=(e+s)/2;
 nth_element(geom.begin()+s,geom.begin()+m,geom.begin()+e,[=](Triangle&a,Triangle&b){return a.ctr[k]<b.ctr[k];});
 tree[node].axis=k;
 int c0=split(s,m),c1=split(m,e);
 tree[node].children[0]=c0;tree[node].children[1]=c1;
 return node;
}
template<bool any=false> inline int trace(Ray r,float &dist){
 int stack[64]={0},sz=1;int best=-1;
 while(sz){
   const auto&n=tree[stack[--sz]];
   if(!n.box.intersect(r,dist))continue;
   if(!n.n){
      int swap=r.d[n.axis]<0;
      stack[sz++]=n.children[1-swap];stack[sz++]=n.children[swap];continue;
   }
   for(int k=n.start;k<n.start+n.n;k++){
     const auto&t=geom[k];V h=r.d.cross(t.d2);
     float det=t.d1.dot(h);if(fabsf(det)<1.e-8f)continue;
     float inv=1.f/det;V offset=r.o-t.o;float u=inv*h.dot(offset);if(u<0||u>1)continue;
     V q=offset.cross(t.d1);
     float v=r.d.dot(q)*inv;
     if(v<0||u+v>1)continue;
     float d=t.d2.dot(q)*inv;
     if(d<.002f||d>=dist)continue;
     if(any)return k;
     best=k;dist=d;
   }
 }
 return best;
}
struct Sample{V energy;float sky;};
static inline V sky(V d){
  if(d.y<0)return V{.112f,.127f,.091f};
  return V{.458f,.536f,.685f}*(.65f+d.y*.542f);
}
static inline V solar(V p,V normal,V s){
 float gain=normal.dot(s);
 if(gain<=0)return V{};
 float l=45;
 return trace<true>(Ray(p,s),l)<0?V{1.47f,1.33f,1.105f}*gain:V{};
}
static inline Sample get(V p,V d,V s,V secondary){
 float dist=36.f;
 int k=trace(Ray(p,d),dist);
 if(k<0)return {sky(d),d.y>0?1.f:0.f};
 const auto&t=geom[k];
 const V n=t.n*(t.n.dot(d)<0?1.f:-1.f),q=p+d*dist+n*.006f;
 V radiance=solar(q,n,s);
 const V b=(n+secondary).unit();
 float l=28.f;int k2=trace(Ray(q,b),l);
 if(k2<0)radiance=radiance+sky(b);
 else{
   const auto&f=geom[k2];
   const V N=f.n*(f.n.dot(b)<0?1.f:-1.f),Q=q+b*l+N*.007f;
   const V base=V{.16f,.169f,.177f}*(.85f+.45f*N.y);
   radiance=radiance+(solar(Q,N,s)+base)*f.r;
 }
 return {radiance*t.r,0};
}
const int sx=130,sy=50,sz=112;
const float step=.25f;
const V origin{-17.5f,-.5f,-14.f};
const int n=sx*sy*sz;
vector<Sample> output(n);
atomic<int> zslice{0};
constexpr int rays=96;
void bake(){
 V dirs[32][rays],suns[9];
 for(int k=0;k<32;k++)for(int j=0;j<rays;j++){
   float u=2*(j+.5f)/rays-1,v=sqrtf(max(0.f,1-u*u)),a=j*2.3999632f+k*.19635f;
   dirs[k][j]={v*cosf(a),u,v*sinf(a)};
 }
 for(int j=0;j<9;j++){
   float a=.794f-.133f*j;
   suns[j]=V{sinf(a),1.26f,cosf(a)}.unit();
 }
 for(;;){
   int z=zslice.fetch_add(1);if(z>=sz)return;
   for(int y=0;y<sy;y++)for(int x=0;x<sx;x++){
     int idx=(z*sy+y)*sx+x;
     V p=origin+V{x+.5f,y+.5f,z+.5f}*step;
     // The closed opaque core is never sampled from outside the openings.
     if(fabsf(p.x)<5.78f&&fabsf(p.z)<5.78f&&p.y<8.55f)continue;
     Sample s={};
     unsigned seed=(idx*747796405u+2891336453u);
     for(int j=0;j<rays;j++){
       seed=1664525u*seed+1013904223u;
       Sample q=get(p,dirs[(idx*11)%32][j],suns[(seed>>13)%9],dirs[(seed>>24)&31][(seed>>6)%rays]);
       s.energy=s.energy+q.energy;s.sky+=q.sky;
     }
     output[idx]={s.energy*(1.f/rays),s.sky/rays};
   }
   if(z%16==0){fprintf(stderr,"probes %d/%d\n",z+1,sz);fflush(stderr);}
 }
}
int main(){
 FILE*f=fopen("checks/light-tris.bin","rb");if(!f)return 1;
 Face in;while(fread(&in,sizeof(Face),1,f)){
   auto u=in.b-in.a,v=in.c-in.a;
   geom.push_back({in.a,u,v,u.cross(v).unit(),in.c0,(in.a+in.b+in.c)*(1.f/3)});
 }
 fclose(f);split(0,(int)geom.size());
 auto t=chrono::steady_clock::now();
 vector<thread> pool;
 for(unsigned j=0;j<min(7u,max(2u,thread::hardware_concurrency()-2u));j++)pool.emplace_back(bake);
 for(auto&th:pool)th.join();
 vector<unsigned char> rgba(n*4);
 for(int i=0;i<n;i++){
    auto&s=output[i];
    for(int j=0;j<3;j++)rgba[4*i+j]=(uint8_t)roundf(255.f*sqrtf(min(1.f,s.energy[j])));
    rgba[4*i+3]=(uint8_t)roundf(min(255.f,s.sky*420.f));
 }
 FILE*w=fopen("checks/probes.bin","wb");if(!w)return 2;
 fwrite(rgba.data(),1,rgba.size(),w);fclose(w);
 fprintf(stderr,"Baked %d irradiance probes in %.2f s\n",n,chrono::duration<float>(chrono::steady_clock::now()-t).count());
}
