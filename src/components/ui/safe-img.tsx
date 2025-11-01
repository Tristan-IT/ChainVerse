import React, { useState } from 'react';

interface SafeImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
	src: string;
	alt: string;
	radius?: string;
}

const SafeImg: React.FC<SafeImgProps> = ({ src, alt, radius='0.75rem', className='', style, ...rest }) => {
	const [loaded, setLoaded] = useState(false);
	const [error, setError] = useState(false);
	return (
		<div className={`relative overflow-hidden bg-gradient-to-br from-border/40 to-border/10 ${className}`} style={{ borderRadius: radius, aspectRatio: rest.height? undefined : '16/9', ...style }}>
			{!loaded && !error && (
				<div className="absolute inset-0 animate-pulse bg-border/30" />
			)}
			{error && (
				<div className="absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground">image failed</div>
			)}
			{!error && <img src={src} alt={alt} onLoad={()=>setLoaded(true)} onError={()=>setError(true)} className={`w-full h-full object-cover transition-opacity duration-500 ${loaded?'opacity-100':'opacity-0'}`} loading="lazy" {...rest} />}
		</div>
	);
};

export default SafeImg;
