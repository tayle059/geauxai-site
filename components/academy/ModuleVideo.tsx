import { signedEmbedUrl, VIDEO_URL_TTL_SECONDS } from '@/lib/learn/video';

/** A module's introduction video: a Bunny Stream embed with a signed URL that expires in 4 hours. */
export default function ModuleVideo({ videoId, moduleTitle }: { videoId: string; moduleTitle: string }) {
  const expires = Math.floor(Date.now() / 1000) + VIDEO_URL_TTL_SECONDS;
  return (
    <div className="video-frame">
      <iframe
        src={signedEmbedUrl(videoId, expires)}
        title={`Module introduction: ${moduleTitle}`}
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        loading="lazy"
      />
    </div>
  );
}
