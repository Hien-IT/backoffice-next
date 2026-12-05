# 009: Flows và tự động hóa

> Thuộc mục 6 của [SPECKIT-GUIDE.md](../../SPECKIT-GUIDE.md). "Mục N" trong file này là mục N của file đó.

Trạng thái: Đã xong. Thư mục: `specs/009-flows-automation/`. Làm trên: branch `009-flows-automation` do Spec Kit tạo. Model: mục 8, cột "feature lõi".

**1. `/speckit.specify`**

```text
/speckit.specify App mới chạy flows giống hệt Directus. Flow và operation lưu trong directus_flows và directus_operations. Hỗ trợ các trigger: event (hook action và filter trên items và các collection hệ thống, cùng tên event như Directus), schedule (cron), webhook (/flows/trigger/:id, GET/POST, đồng bộ hoặc bất đồng bộ), manual (nút bấm trên item) và another flow. Hỗ trợ mọi operation có sẵn: condition, exec, item-create/read/update/delete, json-web-token, log, mail, notification, request, sleep, transform, trigger flow, throw error. Operation exec (Run Script) chạy JavaScript trong sandbox isolated-vm với giới hạn FLOWS_RUN_SCRIPT_MAX_MEMORY và FLOWS_RUN_SCRIPT_TIMEOUT giống Directus. Operation mail không gửi email, chỉ ghi log và trả kết quả thành công như khi gửi xong. Hỗ trợ dữ liệu $trigger, $last, $accountability, $env và nhánh resolve/reject. Flow theo lịch dùng lock trên Redis, nên khi cả Directus và app mới cùng chạy thì mỗi lượt chỉ một bên thực thi. Khi flow thay đổi ở app này, app kia nạp lại flow qua bus. Log chạy flow ghi vào activity và revisions giống Directus. Tham chiếu directus/api/src/flows.ts, operations, services/flows.ts, operations.ts. Tiêu chí chấp nhận: cùng một flow cho kết quả giống nhau ở hai app, và flow theo lịch không bị chạy hai lần.
```

**2. `/speckit.clarify`**

```text
/speckit.clarify Tập trung: lock flow theo lịch, operation mail không gửi, sandbox Run Script, nạp lại flow qua bus.
```

**3. `/speckit.plan`**

```text
/speckit.plan Node 22, pnpm 10, Nx monorepo, apps/api là NestJS (TypeScript strict), truy cập DB bằng Knex với các dialect như directus/api/src/database/helpers, cache và bus bằng Redis (ioredis) theo đúng key và kênh của Directus, validate bằng Joi hoặc Zod giống directus/packages/validation. Port logic từ file tương ứng trong directus/api/src, ghi đường dẫn file gốc ở đầu file. Thư viện nội bộ đặt tên @backoffice/*. Cấu hình đọc bằng thư viện env port từ directus/packages/env, không đổi tên biến. Mỗi service Directus thành một provider NestJS, controller mỏng. Test: Vitest cho unit, test đối chiếu chạy cùng request với Directus 11.17.4 thật và API mới (copy từ directus/tests/blackbox), Docker Compose cho Postgres, MySQL, SQLite và Redis. CI trên GitHub Actions, coverage BE tối thiểu 80%. Feature 009: port flows.ts (FlowManager: event filter/action, schedule qua SynchronizedClock trên Redis, webhook /flows/trigger/:id, manual, operation) và 15 operation có sẵn (exec trong isolated-vm 5.0.3 với FLOWS_RUN_SCRIPT_*, mail chỉ ghi log D-34); FlowsService/OperationsService nạp lại qua kênh bus flows; micromustache 8.0.3, p-queue 8.1.0; suite tests/parity/src/flows, profile flows-schedule.
```

**4. `/speckit.checklist`** (tùy chọn)

```text
/speckit.checklist flows: kiểm yêu cầu trigger, operation, lock theo lịch
```

**5. `/speckit.tasks`**

```text
/speckit.tasks
```

**6. `/speckit.analyze`**

```text
/speckit.analyze
```

**7. `/speckit.implement`**

```text
/speckit.implement Chạy test đối chiếu sau mỗi phase. Xong thì chạy đủ test đối chiếu, graphify update ., rồi merge branch 009-flows-automation vào main.
```
