import { Link } from 'react-router-dom';
import { buttonClass } from '../components/ui/buttonStyles.ts';
import { PhotoBanner } from '../components/ui/PhotoBanner.tsx';
import { photo } from '../components/ui/photos.ts';

export function NotFoundPage() {
  return (
    <PhotoBanner src={photo('reflectores.jpg')} className="mb-16">
      <section className="flex flex-col items-start py-10">
        <p className="font-poster text-[clamp(5rem,18vw,12rem)] leading-none tracking-tight text-primary-300">
          404
        </p>
        <h1 className="mt-2 title-page">Fuera de la mesa</h1>
        <p className="mt-4 text-neutral-200 sm:text-lg">La página que buscas no existe.</p>
        <Link to="/" className={buttonClass('primary', 'mt-8 h-12 px-6')}>
          Volver al inicio
        </Link>
      </section>
    </PhotoBanner>
  );
}
