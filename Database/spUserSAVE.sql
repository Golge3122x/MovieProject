USE [MovieDB]
GO
/****** Object:  StoredProcedure [dbo].[spUserSAVE]    Script Date: 18.12.2026 11:09:37 ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
ALTER PROCEDURE [dbo].[spUserSAVE]
	@ActiveUserID int,
	@UserID int,
	@UserName nvarchar(100),
	@FirstName nvarchar(50),
	@LastName nvarchar(50),
	@Email nvarchar(255),
	@Password nvarchar(500) = null,
	@RoleID bit = null
as
begin
	begin try
		declare @TransactionName nvarchar(20) = 'Transaction1',
				@vRowCount int = 0,
				@vToday datetime = getdate(),
				@vRecordID int,
				@vDuplicateCount int = 0,
				@vEmailDuplicateCount int = 0,
				@vRoleID bit

		select @Email = ltrim(rtrim(@Email));

		begin tran @TransactionName
			select @vRowCount = COUNT(*) from Users u where u.UserID = @UserID and u.Active = 1
			select @vRoleID = u.RoleID from Users u with (holdlock) where u.UserID = @ActiveUserID and u.Active = 1

			if @ActiveUserID is null or @ActiveUserID = 0
				begin
					exec Log.sysErrorThrowException 60008, @ActiveUserID;
				end

			if @UserID is null
				begin
					exec Log.sysErrorThrowException 60006, @ActiveUserID;
				end

			if @UserID = -1
				begin
					if @RoleID is not null
						begin
							exec Log.sysErrorThrowException 60003, @ActiveUserID;
						end

					if nullif(ltrim(rtrim(@Password)), '') is null
						begin
							exec Log.sysErrorThrowException 60005, @ActiveUserID;
						end
				end
			else
				begin
					if @ActiveUserID < 1 or @vRoleID is null
						begin
							exec Log.sysErrorThrowException 60008, @ActiveUserID;
						end

					if @vRoleID = 0 and (@ActiveUserID <> @UserID or @RoleID is not null)
						begin
							exec Log.sysErrorThrowException 60003, @ActiveUserID;
						end

					if @RoleID = 0 and @ActiveUserID = @UserID and not exists
					(
						select
							1
						from
							Users u with (updlock, holdlock)
						where
							u.UserID <> @UserID and
							u.RoleID = 1 and
							u.Active = 1
					)
						begin
							exec Log.sysErrorThrowException 60003, @ActiveUserID;
						end
				end

			if @UserName like '%[^a-zA-Z0-9_]%' collate Latin1_General_BIN
			begin
				exec Log.sysErrorThrowException 60010, @ActiveUserID;
			end

			if @vRowCount = 0 and @UserID <> -1
			begin
				exec Log.sysErrorThrowException 60006, @ActiveUserID;
			end

			select @vDuplicateCount = COUNT(*) from Users u where u.UserName = @UserName and u.UserID <> @UserID
			select @vEmailDuplicateCount = COUNT(*) from Users u where u.Email = @Email and u.UserID <> @UserID

			if @vDuplicateCount > 0
			begin
				exec Log.sysErrorThrowException 60002,@ActiveUserID;
			end

			if @vEmailDuplicateCount > 0
			begin
				exec Log.sysErrorThrowException 60012, @ActiveUserID;
			end

			if @UserID = -1
				begin
					insert into Users
					(UserName, FirstName, LastName, Email, PasswordHash, RoleID, Active, CreateDate)
					values
					(@UserName, dbo.fn_InitCap(@FirstName), UPPER(@LastName), @Email, HASHBYTES('SHA2_512', @Password), 0, 1, @vToday)
					select @vRecordID = SCOPE_IDENTITY();
				end
			else
				begin
					update Users
						set
							UserName = @UserName,
							FirstName = dbo.fn_InitCap(@FirstName),
							LastName = UPPER(@LastName),
							Email = @Email,
							RoleID = isnull(@RoleID, RoleID)
						where
							UserID = @UserID and
							Active = 1

					if @@rowcount = 0
						begin
							exec Log.sysErrorThrowException 60006, @ActiveUserID;
						end

					select @vRecordID = @UserID
				end
		commit;
		select @vRecordID as "Result"

	end try

	begin catch
		if @@trancount > 0 rollback tran @TransactionName;
		declare @vErrorNumber int, @vErrorMessage nvarchar(1000), @vLogErrorID int, @vCustomMessage varchar(200);
		select @vErrorNumber = error_number(), @vErrorMessage = error_message();
		if @vErrorNumber < 50000
			begin
				exec Log.sysErrorLogRuntimeSAVE @vErrorNumber, @vErrorMessage, @ActiveUserID, @vLogErrorID output;
				select @vCustomMessage = 'Veritabanı Hatası! [' + cast(@vLogErrorID as varchar(20)) + ']';
				throw 50005, @vCustomMessage, 1;
			end
		else begin; throw; end
	end catch;
end
GO
