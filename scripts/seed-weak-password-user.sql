-- Precondition of TC-AUTH-10: a user whose correct password ("weakpass")
-- does not meet the current password policy. A weak password cannot be
-- saved through the API, so it is written directly into the database.
INSERT INTO hs_hr_employee (emp_lastname, emp_firstname, emp_middle_name, employee_id)
VALUES ('User', 'Weak', '', 'WEAK001');
INSERT INTO ohrm_user (user_role_id, emp_number, user_name, user_password, deleted, status, date_entered)
VALUES (2, LAST_INSERT_ID(), 'weakuser01', '$2y$12$vB2sDtol12RWk62ovMxYWuxE/O2UZXeT7OP5vrFcP3z8UNaz17dtK', 0, 1, NOW());
