import { videoPath } from '@/lib/learn/video';

/**
 * A module's introduction video, played straight from the academy. The video address only answers
 * students who can open the course, so the file is as private as the lesson around it.
 */
export default function ModuleVideo({ courseSlug, file, moduleTitle }: { courseSlug: string; file: string; moduleTitle: string }) {
  return (
    <div className="video-frame">
      <video
        src={videoPath(courseSlug, file)}
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload"
        aria-label={`Module introduction: ${moduleTitle}`}
      />
    </div>
  );
}
