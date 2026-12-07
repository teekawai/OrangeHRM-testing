-- Chỉ giữ các module trong phạm vi kiểm thử: Authentication (auth), Admin, PIM, Leave.
-- Các module còn lại vẫn có code backend (Core phụ thuộc vào chúng) nhưng bị TẮT,
-- nên không xuất hiện trên menu và route của chúng trả về lỗi "module disabled".
UPDATE ohrm_module SET status = 0
WHERE name IN ('time','attendance','recruitment','recruitmentApply','performance',
               'directory','maintenance','marketPlace','buzz','mobile','claim','dashboard');

-- Dashboard bị tắt -> trang đích sau đăng nhập: Admin vào danh sách nhân viên, ESS vào My Info.
UPDATE ohrm_home_page SET action = 'pim/viewEmployeeList' WHERE user_role_id = (SELECT id FROM ohrm_user_role WHERE name = 'Admin');
UPDATE ohrm_home_page SET action = 'pim/viewMyDetails'    WHERE user_role_id = (SELECT id FROM ohrm_user_role WHERE name = 'ESS');
