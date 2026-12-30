# MissionJam

8시간마다 다른 창작 미션이 열리는 웹 콘테스트. [운영 정책과 기능 명세](SPEC.md)

## 로컬 개발

Node.js 24와 npm을 사용한다. 먼저 저장소 루트에서 아래 명령을 실행한다.

```sh
npm ci
npm run db:setup
npm run dev
```

- http://localhost:3000 에서 Next.js 홈을 확인한다. /api/round는 서버 시계 기준으로 현재 라운드 하나만 조회한다.
- 기본 DB는 .local/pg에 저장되는 PGlite다. 개발 서버를 끈 상태에서 db:setup을 실행하면 현재 슬롯부터 21개를 채우고 기존 라운드는 유지한다. 로컬 DB는 한 번에 서버 한 개만 사용한다.
- 기존 [클릭형 목업](public/prototype.html)은 그대로 보존했다. 홈에서 연결한 참여, 출품작, 아카이브는 아직 이 목업을 사용한다. 목업은 자체 시계와 예시 데이터를 사용하며 내용이 DB에 저장되지 않는다.
- 로그인과 출품·투표 쓰기 API는 미구현이다. DB는 라운드별 1인 1작품, 작품당 1표, 본인 투표 금지, 1인 3표, 공동 순위를 지원한다. 마감 시각 검증과 결과 확정은 쓰기 API 구현 시 추가해야 한다.

## Neon 전환

미션잼 전용 PostgreSQL 개발 브랜치가 준비되면 해당 연결 문자열을 서버 전용 DATABASE_URL로 설정한다. 로컬 .env.local은 커밋하지 않는다. 원격 DB에 스키마를 적용할 때는 대상 브랜치와 권한을 확인하고 아래 명령을 실행한다.

```sh
node --env-file=.env.local --import tsx db/setup.ts --remote
```

원격 초기화는 예시 데이터를 넣지 않는다. rounds에 한국 시간 06시, 14시, 22시 중 시작 시각을 지정해 라운드를 등록한다. 현재 슬롯이 비어 있으면 API는 404를 반환한다. Vercel에서는 DATABASE_URL이 필수다.

## 검증

```sh
npm test
npm run typecheck
npm run build
```

테스트는 별도의 메모리 DB에서 실행한다. 빌드 뒤 npm start로 실행할 수 있다.
