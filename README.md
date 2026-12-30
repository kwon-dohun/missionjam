# MissionJam

한국 시간 06시, 14시, 22시에 시작하는 8시간 창작 콘테스트. [운영 규칙](SPEC.md) · [기존 클릭형 목업](public/prototype.html)

## 로컬 시작

Node.js 24와 npm을 사용한다. 처음 실행할 때 아래 순서로 설정한다. 기존 .env.local이 있으면 덮어쓰지 않는다.

```sh
npm ci
node -e "const fs=require('node:fs'); fs.writeFileSync('.env.local',fs.readFileSync('.env.example','utf8').replace('BETTER_AUTH_SECRET=','BETTER_AUTH_SECRET='+require('node:crypto').randomBytes(40).toString('hex')).replace('MJ_LOCAL_LOGIN=0','MJ_LOCAL_LOGIN=1'),{flag:'wx'})"
npm run db:setup
npm run dev -- --hostname 127.0.0.1 --port 3187
```

http://127.0.0.1:3187/creator 에서 테스트 이메일과 8자 이상 비밀번호로 가입한 뒤 닉네임을 저장한다. 비밀번호는 다른 서비스와 공유하지 않는다. 두 번째 브라우저 프로필에서 다른 테스트 계정으로 가입하면 상호 투표를 재현할 수 있다.

- 기본 DB는 .local/pg에 저장되는 PGlite다. 한 번에 한 프로세스만 사용한다. 서버를 끄고 db:setup을 실행하면 기존 데이터를 지우지 않고 스키마와 현재부터 21개 예시 슬롯을 준비한다.
- 로컬 이메일 가입은 development, MJ_LOCAL_LOGIN=1, 로컬 DB, 루프백 URL 조건에서만 사용한다. 배포용 DB와 테스트 DB를 분리한다.
- Google, GitHub, Kakao 개발자 앱의 리디렉션 주소는 각각 BETTER_AUTH_URL 뒤에 /api/auth/callback/google, /api/auth/callback/github, /api/auth/callback/kakao 를 붙인다. 해당 ID와 비밀 값이 설정된 버튼만 활성화된다. 실제 공급자별 이메일 제공·동의 범위와 로그인은 별도 검증이 필요하다.
- 환경 변수 파일, 실제 계정과 테스트 데이터는 커밋하지 않는다.

## 동작 범위

홈과 /api/round는 서버 시계 기준 현재 라운드만 조회한다. /contest에서 회원은 라운드에서 허용한 이미지(4MB 이하), YouTube 링크, 외부 웹사이트·게임 링크를 제출하고 수정할 수 있다. 공개 GitHub 저장소를 선택적으로 연결한다. 서버는 이미지를 WebP로 재인코딩한다. 도구와 프롬프트는 선택 사항이다. 수정 시 기존 표와 댓글은 남고 제목과 수정 시각을 확인할 수 있다.

투표는 작품당 1표, 본인 제외, 회원당 3표까지다. DB가 마감 후 변경을 차단하고 공동 순위와 배지를 계산한다. /archive에서 마감된 라운드와 창작자를 검색한다. /creator에서 프로필과 보관함을 관리한다. 라운드 채팅은 최근 100건을 표시하고 종료 후 읽기 전용이다. 출품 목록은 탭이 보일 때 4초마다 변경 번호를 확인하고 변경이 있을 때만 다시 읽는다. 이미지 데이터는 /api/art에서 읽는다.

## 운영과 기록

/inbox에서 사이트 알림을 설정하고 미션을 제안한다. 프로필에서 대화를 차단하고 알림함에서 해제할 수 있다. /admin은 서버에 지정한 관리자만 접근할 수 있다. 권한 설정, 예약, 신고 검토, 검증 결과와 남은 작업은 [인수인계 문서](HANDOFF.md)를 참고한다.

## Neon 전환

미션잼 전용 PostgreSQL 개발 브랜치의 연결 문자열과 인증 설정을 .env.local에 지정하고 MJ_LOCAL_LOGIN을 0으로 바꾼다. 대상을 확인한 후 아래 명령을 실행한다.

```sh
node --env-file=.env.local --import tsx db/setup.ts --remote
```

원격에는 예시 데이터를 넣지 않는다. rounds에 시작 시각, 제목, art(plane, plant, ramen)를 등록해야 한다. 운영 DB는 회원 정보 보호와 권한 검토, 백업, 다중 접속 부하 검증을 거친 후 연결한다.

## 검증과 남은 작업

```sh
npm test
npm run typecheck
npm run build
```

테스트는 별도 메모리 DB를 사용한다. 아직 실제 소셜 로그인 검증, 별도 미디어 저장소와 페이지네이션, 게임 격리 실행, 이메일·푸시 전송, 배포가 남아 있다. 현재 이미지는 소규모 로컬 테스트를 위해 DB에 저장한다. 공개 서비스에 사용하기 전에 전용 저장소로 옮긴다. 현재 마감 결과는 DB 뷰로 집계하며 별도 결과 스냅샷과 알림 작업은 미구현이다.
