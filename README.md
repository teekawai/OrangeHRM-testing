# OrangeHRM-testing

Môi trường kiểm thử cho **báo cáo môn Kiểm thử phần mềm**. Hệ thống được kiểm thử là [OrangeHRM Starter](https://github.com/orangehrm/orangehrm) 5.9.1, đã rút gọn chỉ còn 4 module, có đủ frontend (Vue 3) và backend (PHP 8.3), chạy bằng Docker.

| Module | Phạm vi |
|---|---|
| **Authentication** | Đăng nhập, đăng xuất, quên mật khẩu |
| **Admin** | Quản lý user, phân quyền |
| **PIM** | Quản lý hồ sơ nhân viên |
| **Leave** | Cấp, xin, gán, duyệt và huỷ phép |

## Yêu cầu

- Docker Desktop (có Docker Compose v2)

## Cài đặt và chạy

```bash
git clone https://github.com/teekawai/OrangeHRM-testing.git
cd OrangeHRM-testing
docker compose up -d --build
docker compose logs -f app
```

Lần đầu mất khoảng 5–10 phút để build, sau đó container tự cài database. Khi log hiện dòng `Cài đặt xong` là dùng được.

| | |
|---|---|
| Ứng dụng | http://localhost:8080 |
| Tài khoản admin | `Admin` / `Admin@Ohrm2026` |
| MariaDB từ máy host | `localhost:3307`, user `root` / `root`, database `orangehrm` |
| Adminer (xem DB, tuỳ chọn) | `docker compose --profile tools up -d` rồi mở http://localhost:8081 (server `db`) |

Có thể đổi cổng và mật khẩu bằng cách tạo file `.env` từ `.env.example`.

### Lệnh hay dùng

| Việc | Lệnh |
|---|---|
| Tắt | `docker compose stop` |
| Bật lại | `docker compose start` |
| Reset về dữ liệu sạch | `docker compose down -v` rồi `docker compose up -d` |

## Cấu trúc

```
docker-compose.yml        db (MariaDB) + app (PHP/Apache) + adminer (tuỳ chọn)
docker/Dockerfile         multi-stage: build Vue -> composer -> php:8.3-apache
docker/entrypoint.sh      chờ DB, tự cài OrangeHRM lần đầu, chạy post-install.sql
docker/post-install.sql   tắt module ngoài phạm vi, đổi trang đích sau đăng nhập
app/                      mã nguồn OrangeHRM đã rút gọn
  src/plugins/            backend theo module (Api, Service, Dao, entity)
  src/client/src/         frontend Vue theo module
```

| Module | Backend | Frontend |
|---|---|---|
| Authentication | `app/src/plugins/orangehrmAuthenticationPlugin` | `app/src/client/src/orangehrmAuthenticationPlugin` |
| Admin | `app/src/plugins/orangehrmAdminPlugin` | `app/src/client/src/orangehrmAdminPlugin` |
| PIM | `app/src/plugins/orangehrmPimPlugin` | `app/src/client/src/orangehrmPimPlugin` |
| Leave | `app/src/plugins/orangehrmLeavePlugin` | `app/src/client/src/orangehrmLeavePlugin` |

## Đã thay đổi gì so với OrangeHRM gốc

Logic nghiệp vụ được giữ nguyên, để lỗi tìm được khi kiểm thử là lỗi của chính OrangeHRM.

- **Xoá hẳn** các plugin không module nào phụ thuộc: Claim, Corporate Directory, Mobile, Workspace Notifications (backend), FreeTrial (frontend).
- **Giữ code nhưng tắt** Time, Attendance, Recruitment, Performance, Buzz, Dashboard, Maintenance… Lõi phân quyền và entity `Employee` phụ thuộc trực tiếp vào code của các module này, nên không xoá được mà không sửa hệ thống. Chúng có `status = 0` trong bảng `ohrm_module` nên không hiện trên menu.
- **Trang đích sau đăng nhập:** Admin vào danh sách nhân viên, ESS vào My Info (Dashboard đã tắt).
- **Mật khẩu admin mặc định đủ mạnh**, để không bị bắt đổi mật khẩu ở lần đăng nhập đầu.

## Vì sao dùng MariaDB, không dùng PostgreSQL

OrangeHRM chỉ hỗ trợ MySQL/MariaDB:
- Driver `pdo_mysql` được viết cứng trong code.
- Schema là khoảng 4.800 dòng SQL dành riêng cho MySQL, trải qua 37 phiên bản migration.
- Code dùng các hàm riêng của MySQL (`DATE_FORMAT`, `TIMESTAMPDIFF`…).
- `LIKE` trên PostgreSQL phân biệt hoa thường, nên chức năng tìm kiếm sẽ cho kết quả khác bản gốc.

Chuyển sang PostgreSQL nghĩa là phải viết lại schema và installer. Khi đó hệ thống đem đi kiểm thử không còn là OrangeHRM gốc.

## Lưu ý khi kiểm thử

- **Không có trang tự đăng ký.** Admin tạo tài khoản ở *PIM → Add Employee* (bật *Create Login Details*) hoặc *Admin → User Management → Add*.
- **Vai trò:** Admin và ESS. Supervisor là nhân viên được gán làm cấp trên của người khác (*PIM → Report-to*).
- **Chính sách mật khẩu:** tối thiểu 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt.
- **Quên mật khẩu** cần cấu hình email ở *Admin → Configuration → Email Configuration*.

## Giấy phép

OrangeHRM theo giấy phép GPL-3.0 (xem `app/LICENSE`).
