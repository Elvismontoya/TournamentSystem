import { Link } from 'react-router-dom';
import { buttonClass } from '../components/ui/buttonStyles.ts';
import { PhotoBanner } from '../components/ui/PhotoBanner.tsx';
import { photo } from '../components/ui/photos.ts';

export function NotFoundPage() {
  return (
    <div className="page-container py-8">
      <PhotoBanner src={photo('reflectores.jpg')}>
        <section className="flex flex-col items-start py-10">
          <p className="font-poster text-[clamp(5rem,18vw,12rem)] leading-none tracking-tight text-primary-300">
            404
          </p>
          <h1 className="mt-2 font-poster text-4xl tracking-tight text-white uppercase sm:text-5xl">
            Fuera de la mesa
          </h1>
          <p className="mt-3 text-neutral-300">La página que buscas no existe.</p>
          <Link to="/" className={buttonClass('primary', 'mt-8 h-12 px-6')}>
            Volver al inicio
          </Link>
        </section>
      </PhotoBanner>
    </div>
  );
}
