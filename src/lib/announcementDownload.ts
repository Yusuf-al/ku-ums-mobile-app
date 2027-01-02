import { env } from "@/config/env";
import { saveFile, type DownloadResult } from "@/lib/fileDownload";
import type { AnnouncementAttachment } from "@/types/announcement";

export { forgetDownloadFolder } from "@/lib/fileDownload";

export const downloadAttachment = (attachment: AnnouncementAttachment, options: { askFolder?: boolean } = {}): Promise<DownloadResult> =>
  saveFile(
    {
      group: "announcements",
      id: attachment.id,
      name: attachment.fileName,
      mimeType: attachment.fileMimeType,
      url: `${env.apiBaseUrl}/announcement/attachments/${encodeURIComponent(attachment.id)}/download`,
      withToken: true,
    },
    options
  );
