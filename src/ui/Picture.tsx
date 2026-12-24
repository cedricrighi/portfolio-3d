import { usePictureUrl } from "../pictures";

interface PictureProps {
	src: string;
	alt: string;
	width: number;
	height: number;
	className?: string;
}

/** Image d'une fiche. Ses dimensions réservent la place pendant le chargement. */
export default function Picture({ src, ...image }: PictureProps) {
	return <img {...image} src={usePictureUrl(src)} alt={image.alt} />;
}
