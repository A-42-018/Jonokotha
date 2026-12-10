import NoticeWork from "@/components/publisher/NoticeWork";

export default async function Page({ params }: PageProps<"/publish/[ref]">) {
  return <NoticeWork noticeRef={(await params).ref} />;
}
