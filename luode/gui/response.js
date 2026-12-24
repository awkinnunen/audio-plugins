    // Luode, 2026-12-23. Transfer functions adapted from x42 fil4.lv2
    // (C) Fons Adriaensen and Robin Gareus. GPL-2.0-or-later.
    // These functions evaluate the DSP coefficients at the Dwarf sample rate.
    const fs=48000, tau=2*Math.PI;
    const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
    function shelf(f,q,g,high){
        const A=Math.sqrt(g),p=A+1,m=A-1,c=Math.cos(tau*f),t=Math.sqrt(A)*Math.sin(tau*f)/q;
        return high?
          [A*(p+m*c+t),-2*A*(m+p*c),A*(p+m*c-t),p-m*c+t,2*(m-p*c),p-m*c-t]:
          [A*(p-m*c+t), 2*A*(m-p*c),A*(p-m*c-t),p+m*c+t,-2*(m+p*c),p+m*c-t];
    }
    function coefficients(k,db){
        const f=v[k+'_freq']/fs, res=v[k+'_res'];
        if(k==='hp'){
            const q=clamp(.7+.78*Math.tanh(1.82*(res-.8)),0,1.6);
            const a=Math.exp(-tau*f),g=1+f+2*q*f,t=g*q*a*(a-1);
            return [[g*a,-2*g*a,g*a,1,-2*a+t,a*a-t]];
        }
        if(k==='lp'){
            const fb=clamp(3*Math.pow(res,3.20772),0,9),u=f/Math.sqrt(1+fb);
            const a=1-Math.exp(-tau*u),b=1-Math.exp(-tau*(.25+.5*u));
            const r=fb*(1+(f/(.25+.5/fs+f))**2)/(1+(4*f)**2);
            return [[a*a*(1+r),0,0,1,-2*(1-a)+r*a*a,(1-a)**2],
                [b*b,0,0,1,-2*(1-b),(1-b)**2],shelf(1/3,.444,.5,true)];
        }
        const bw=v[k+'_bw'],g=10**(db*.05),shape=v[k+'_shape'];
        if(shape===3){
            const t=shelf(f,Math.SQRT1_2/Math.sqrt(1+bw*bw),g*g,true);
            for(let j=0;j<3;j++)t[j]/=g;
            return [t];
        }
        if(shape)return [shelf(f,clamp(.2129+bw/2.25,.25,2),g,shape===2)];
        const b=7*bw*f/Math.sqrt(g), k2=(1-b)/(1+b), a1=-Math.cos(tau*f)*(1+k2), x=.5*(g-1)*(1-k2);
        return [[1+x,a1,k2-x,1,a1,k2]];
    }
    function response(filters,c,s){
        let e=1;
        for(const [b0,b1,b2,a0,a1,a2] of filters){
            const x=(b0+b2)*c+b1,y=(b0-b2)*s,u=(a0+a2)*c+a1,w=(a0-a2)*s;
            e*=(x*x+y*y)/(u*u+w*w);
        }
        return 10*Math.log10(Math.max(e,1e-14));
    }
