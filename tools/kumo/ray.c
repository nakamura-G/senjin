// 三角形の木（BVH）と光線。陰りと日陰を焼き込むための小さな道具
#include <stdlib.h>
#include <math.h>
#include <pthread.h>
typedef struct { float lo[3], hi[3]; int l, n; } Nd;
static Nd *N; static int nn; static float (*T)[9]; static float *ce; static int *ix;
static void bb(Nd *d, int a, int b){ for(int k=0;k<3;k++){d->lo[k]=1e9;d->hi[k]=-1e9;} for(int i=a;i<b;i++) for(int v=0;v<3;v++) for(int k=0;k<3;k++){ float x=T[ix[i]][v*3+k]; if(x<d->lo[k])d->lo[k]=x; if(x>d->hi[k])d->hi[k]=x; } }
static void rec(int id, int a, int b){ bb(&N[id],a,b); if(b-a<=4){N[id].l=a;N[id].n=b-a;return;}
  float lo[3]={1e9,1e9,1e9},hi[3]={-1e9,-1e9,-1e9}; for(int i=a;i<b;i++)for(int k=0;k<3;k++){float x=ce[ix[i]*3+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}
  int best=-1,bs=0;float bc=1e30; for(int k=0;k<3;k++){ float e=hi[k]-lo[k]; if(e<1e-5)continue; int c[12]={0};float L[12][3],H[12][3]; for(int j=0;j<12;j++)for(int q=0;q<3;q++){L[j][q]=1e9;H[j][q]=-1e9;}
    for(int i=a;i<b;i++){int j=(int)((ce[ix[i]*3+k]-lo[k])/e*11.999f);c[j]++;for(int v=0;v<3;v++)for(int q=0;q<3;q++){float x=T[ix[i]][v*3+q];if(x<L[j][q])L[j][q]=x;if(x>H[j][q])H[j][q]=x;}}
    for(int s=1;s<12;s++){ float A=0;for(int side=0;side<2;side++){float l[3]={1e9,1e9,1e9},h[3]={-1e9,-1e9,-1e9};int m=0;for(int j=side?s:0;j<(side?12:s);j++){m+=c[j];for(int q=0;q<3;q++){if(L[j][q]<l[q])l[q]=L[j][q];if(H[j][q]>h[q])h[q]=H[j][q];}} if(!m){A=1e30;break;} float x=h[0]-l[0],y=h[1]-l[1],z=h[2]-l[2];A+=m*(x*y+y*z+z*x);} if(A<bc){bc=A;best=k;bs=s;} } }
  int m; if(best<0) m=(a+b)/2; else { float t=lo[best]+(hi[best]-lo[best])*bs/11.999f; m=a; for(int i=a;i<b;i++) if((int)((ce[ix[i]*3+best]-lo[best])/(hi[best]-lo[best])*11.999f)<bs){int q=ix[i];ix[i]=ix[m];ix[m]=q;m++;} if(m==a||m==b)m=(a+b)/2; (void)t; }
  int c=nn; nn+=2; N[id].l=c; N[id].n=0; rec(c,a,m); rec(c+1,m,b); }
void build(float *t, int n){ T=(void*)t; ce=malloc(12L*n); ix=malloc(4L*n); for(int i=0;i<n;i++){ix[i]=i;for(int k=0;k<3;k++)ce[i*3+k]=(T[i][k]+T[i][3+k]+T[i][6+k])/3;} N=malloc(sizeof(Nd)*2L*n+64); nn=1; rec(0,0,n); }
static float hit(const float*o,const float*d,float tm,int any){ float iv[3]; for(int k=0;k<3;k++) iv[k]=1.f/(fabsf(d[k])<1e-9f?1e-9f:d[k]); int st[64],sp=0; st[sp++]=0; while(sp){ Nd*q=&N[st[--sp]]; float a=0,b=tm; for(int k=0;k<3;k++){float x=(q->lo[k]-o[k])*iv[k],y=(q->hi[k]-o[k])*iv[k]; if(x>y){float w=x;x=y;y=w;} if(x>a)a=x; if(y<b)b=y;} if(a>b)continue;
   if(q->n){ for(int i=q->l;i<q->l+q->n;i++){ float*t=T[ix[i]]; float e1[3],e2[3],p[3],s[3],r[3]; for(int k=0;k<3;k++){e1[k]=t[3+k]-t[k];e2[k]=t[6+k]-t[k];s[k]=o[k]-t[k];} p[0]=d[1]*e2[2]-d[2]*e2[1];p[1]=d[2]*e2[0]-d[0]*e2[2];p[2]=d[0]*e2[1]-d[1]*e2[0]; float D=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2]; if(fabsf(D)<1e-12f)continue; D=1/D; float u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])*D; if(u<0||u>1)continue; r[0]=s[1]*e1[2]-s[2]*e1[1];r[1]=s[2]*e1[0]-s[0]*e1[2];r[2]=s[0]*e1[1]-s[1]*e1[0]; float v=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])*D; if(v<0||u+v>1)continue; float h=(e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2])*D; if(h>1e-4f&&h<tm){tm=h;if(any)return h;} } }
   else { st[sp++]=q->l; st[sp++]=q->l+1; } } return tm; }
typedef struct {const float*P,*Nm,*S;float*ao,*sv;int a,b,nr;} J;
static unsigned rn(unsigned*s){*s^=*s<<13;*s^=*s>>17;*s^=*s<<5;return *s;}
#define RF(s) ((rn(&s)&0xffffff)/16777216.f)
static void*run(void*x){ J*j=x; for(int i=j->a;i<j->b;i++){ unsigned s=i*2654435761u|1; const float*p=j->P+i*3,*n=j->Nm+i*3; float o[3],o2[3],u[3],v[3]; for(int k=0;k<3;k++){o[k]=p[k]+n[k]*.04f+(k==1?.01f:0);o2[k]=p[k]+n[k]*.10f;} float t[3]={0,1,0}; if(fabsf(n[1])>.9f){t[0]=1;t[1]=0;}
   u[0]=t[1]*n[2]-t[2]*n[1];u[1]=t[2]*n[0]-t[0]*n[2];u[2]=t[0]*n[1]-t[1]*n[0]; float l=1/sqrtf(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]+1e-12f); for(int k=0;k<3;k++)u[k]*=l; v[0]=n[1]*u[2]-n[2]*u[1];v[1]=n[2]*u[0]-n[0]*u[2];v[2]=n[0]*u[1]-n[1]*u[0]; float A=0; for(int r=0;r<j->nr;r++){ float a=RF(s)*6.2831853f,b=sqrtf((r+RF(s))/j->nr),c=sqrtf(1-b*b),d[3]; for(int k=0;k<3;k++)d[k]=u[k]*cosf(a)*b+v[k]*sinf(a)*b+n[k]*c; float h=hit(o,d,9.f,0); A+=powf(h/9.f,.6f);} j->ao[i]=A/j->nr;
   float Sv=0; for(int r=0;r<6;r++){ float d[3]; for(int k=0;k<3;k++)d[k]=j->S[k]+(RF(s)-.5f)*.09f; if(hit(o2,d,500.f,1)>=499.f)Sv++; } j->sv[i]=Sv/6; } return 0; }
void bake(const float*P,const float*Nm,int n,const float*S,int nr,float*ao,float*sv){ enum{TH=2}; pthread_t h[TH]; J j[TH]; for(int i=0;i<TH;i++){ j[i]=(J){P,Nm,S,ao,sv,(int)((long)n*i/TH),(int)((long)n*(i+1)/TH),nr}; pthread_create(&h[i],0,run,&j[i]); } for(int i=0;i<TH;i++)pthread_join(h[i],0); }
// 灯り：点ごと・灯りごとの明るさ（壁や箱でさえぎられると0）。L = x,y,z,届く距離
void lamps(const float*P,const float*Nm,int n,const float*L,int m,float*out){ for(int i=0;i<n;i++){ const float*p=P+i*3,*q=Nm+i*3; for(int j=0;j<m;j++){ const float*l=L+j*4; float o[3],d[3],r=0,c=0; for(int k=0;k<3;k++){o[k]=p[k]+q[k]*.05f; d[k]=l[k]-o[k]; r+=d[k]*d[k];} r=sqrtf(r); out[i*m+j]=0; if(r>l[3]||r<1e-3f)continue; for(int k=0;k<3;k++){d[k]/=r;c+=d[k]*q[k];} if(c<=0)continue; if(hit(o,d,r-.12f,1)<r-.13f)continue; float f=1-r/l[3]; out[i*m+j]=f*f*(.35f+.65f*c); } } }
