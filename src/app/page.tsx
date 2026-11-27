// 메인 콘텐츠 영역 확인용 임시 화면. Welcome 화면과 Chat Input은 다음 단계에서 구현한다.
export default function Home() {
  return (
    <div className="mx-auto flex h-full w-full max-w-chat flex-col items-center justify-center gap-2 px-4 text-center">
      <h1 className="text-3xl font-bold">toki.</h1>
      <p className="text-muted">Good conversations start here.</p>
    </div>
  );
}
