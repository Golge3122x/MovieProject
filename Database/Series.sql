-- MovieDB. sqlcmd -b ile tek bağlantıda çalıştırın.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
GO
IF COL_LENGTH('dbo.Movies','IsSeries') IS NULL
    ALTER TABLE dbo.Movies ADD IsSeries bit NOT NULL
        CONSTRAINT DF_Movies_IsSeries DEFAULT (0) WITH VALUES;
-- VideoPath yalnızca izleyiciye açık sürümdür. Hazırlanan film onay bekler.
IF COL_LENGTH('dbo.Movies','PendingVideoPath') IS NULL
    ALTER TABLE dbo.Movies ADD PendingVideoPath nvarchar(1000) NULL;
GO
IF OBJECT_ID('dbo.CK_Movies_SeriesVideo','C') IS NULL
    ALTER TABLE dbo.Movies ADD CONSTRAINT CK_Movies_SeriesVideo
        CHECK (IsSeries = 0 OR NULLIF(LTRIM(RTRIM(VideoPath)),'') IS NULL);

IF OBJECT_ID('dbo.Seasons','U') IS NULL
BEGIN
    CREATE TABLE dbo.Seasons (
        SeasonID int IDENTITY PRIMARY KEY,
        MovieID int NOT NULL REFERENCES dbo.Movies(MovieID) ON DELETE CASCADE,
        SeasonNumber int NOT NULL CHECK (SeasonNumber > 0),
        SeasonName nvarchar(255) NULL,
        Description nvarchar(max) NULL,
        PhotoPath nvarchar(1000) NULL,
        ReleaseDate date NULL,
        CreateDate datetime2 NOT NULL DEFAULT SYSDATETIME(),
        ModifyDate datetime2 NULL,
        CONSTRAINT UQ_SeasonNumber UNIQUE(MovieID,SeasonNumber)
    );
END;
IF OBJECT_ID('dbo.Episodes','U') IS NULL
BEGIN
    CREATE TABLE dbo.Episodes (
        EpisodeID int IDENTITY PRIMARY KEY,
        SeasonID int NOT NULL REFERENCES dbo.Seasons(SeasonID) ON DELETE CASCADE,
        EpisodeNumber int NOT NULL CHECK (EpisodeNumber > 0),
        EpisodeName nvarchar(255) NOT NULL CHECK (LEN(LTRIM(RTRIM(EpisodeName))) > 0),
        Description nvarchar(max) NULL,
        PhotoPath nvarchar(1000) NULL,
        ReleaseDate date NULL,
        VideoPath nvarchar(1000) NULL,
        DurationSeconds int NULL CHECK (DurationSeconds > 0),
        EpisodeIMDBPoint decimal(3,1) NULL CHECK (EpisodeIMDBPoint BETWEEN 0 AND 10),
        IsPublished bit NOT NULL DEFAULT (0),
        CreateDate datetime2 NOT NULL DEFAULT SYSDATETIME(),
        ModifyDate datetime2 NULL,
        CONSTRAINT UQ_EpisodeNumber UNIQUE(SeasonID,EpisodeNumber),
        CONSTRAINT CK_Episodes_Ready CHECK (IsPublished=0 OR NULLIF(LTRIM(RTRIM(VideoPath)),'') IS NOT NULL)
    );
END;
GO
CREATE OR ALTER PROCEDURE  [dbo].[spMovieLIST]
AS
BEGIN
    select
        m.MovieID as "MovieID",
        m.MovieName as "MovieName",
        m.IsSeries as "IsSeries",
        m.Description as "Description",
        m.MovieIMDBPoint as "MovieIMDBPoint",
        m.PhotoPath as "PhotoPath",
        m.LikeCount as "LikeCount",
        m.DislikeCount as "DislikeCount",
        m.CreateDate as "CreateDate",
        m.ModifyDate as "ModifyDate"
    from
        Movies m
    order by
        m.MovieName
END
GO
CREATE OR ALTER PROCEDURE [dbo].[spMovieSAVE]
    @MovieID int,
    @MovieName nvarchar(255),
    @Description nvarchar(max),
    @PhotoPath nvarchar(1000),
    @VideoPath nvarchar(1000),
    @MovieIMDBPoint float,
    @ActiveUserID int,
    @IsSeries bit = NULL,
    @ConfirmTypeChange bit = 0
AS
BEGIN
    SET NOCOUNT ON;
    begin try
        declare @vRoleID int = 0,
                @WasSeries bit,
                @PreviousVideo nvarchar(1000),
                @PendingVideo nvarchar(1000),
                @TransactionName nvarchar(20) = 'Transaction1',
                @vRecordID int,
                @vToday datetime = getdate();
        DECLARE @Removed TABLE (SeasonID int, EpisodeID int, PhotoPath nvarchar(1000), VideoPath nvarchar(1000), PendingVideoPath nvarchar(1000));

        select @vRoleID = u.RoleID from dbo.Users u where u.UserID = @ActiveUserID and u.Active = 1

        begin tran @TransactionName
            SELECT @WasSeries = IsSeries, @PreviousVideo = VideoPath, @PendingVideo = PendingVideoPath
            FROM dbo.Movies WITH (UPDLOCK, HOLDLOCK) WHERE MovieID = @MovieID;

            if @vRoleID <> 1
                begin
                    exec Log.sysErrorThrowException 60003, @ActiveUserID;
                end

            if @WasSeries IS NULL and @MovieID <> -1
                begin
                    exec Log.sysErrorThrowException 60001, @ActiveUserID;
                end

            SET @IsSeries = COALESCE(@IsSeries, @WasSeries, 0);
            IF @ConfirmTypeChange = 1 AND (@WasSeries IS NULL OR @WasSeries = @IsSeries)
                THROW 60101, N'İçerik türü değişti. Kaydı yeniden açın.', 1;
            IF @WasSeries <> @IsSeries
            BEGIN
                IF ISNULL(@ConfirmTypeChange, 0) <> 1
                    THROW 60101, N'Tür değişikliği için silinecek içerikleri onaylayın.', 1;

                -- Dosyaları API yalnızca çevreleyen işlem başarıyla tamamlanırsa kaldırır.
                IF @WasSeries = 1
                BEGIN
                    DELETE e
                    OUTPUT s.SeasonID, deleted.EpisodeID, deleted.PhotoPath, deleted.VideoPath, NULL INTO @Removed
                    FROM dbo.Episodes e WITH (HOLDLOCK)
                    JOIN dbo.Seasons s WITH (XLOCK, HOLDLOCK) ON s.SeasonID=e.SeasonID
                    WHERE s.MovieID=@MovieID;
                    DELETE FROM dbo.Seasons
                    OUTPUT deleted.SeasonID, 0, deleted.PhotoPath, NULL, NULL INTO @Removed
                    WHERE MovieID=@MovieID;
                END
                ELSE INSERT INTO @Removed VALUES (0, 0, NULL, @PreviousVideo, @PendingVideo);
                SET @PendingVideo = NULL;
                SET @VideoPath = NULL;
            END
            ELSE IF @IsSeries = 1 AND NULLIF(LTRIM(RTRIM(@VideoPath)), '') IS NOT NULL
                THROW 60100, N'Diziye doğrudan video eklenemez. Bölüm seçin.', 1;
            ELSE IF NULLIF(LTRIM(RTRIM(@VideoPath)), '') IS NOT NULL AND @VideoPath <> ISNULL(@PreviousVideo,N'')
                THROW 60100, N'Film videosunu yükleyip Yayımla ile onaylayın.', 1;
            ELSE
                SET @VideoPath = @PreviousVideo;

            if @WasSeries IS NULL
                begin
                    insert into dbo.Movies
                        (MovieName, Description, PhotoPath, VideoPath, MovieIMDBPoint, CreateDate, IsSeries)
                    values
                        (@MovieName, @Description,@PhotoPath, @VideoPath, @MovieIMDBPoint, @vToday, ISNULL(@IsSeries,0))

                    select @vRecordID = SCOPE_IDENTITY();
                end
            else
                begin
                    update dbo.Movies
                        set
                            MovieName = @MovieName,
                            Description = @Description,
                            PhotoPath = @PhotoPath,
                            VideoPath = @VideoPath,
                            PendingVideoPath = @PendingVideo,
                            IsSeries = ISNULL(@IsSeries,IsSeries),
                            MovieIMDBPoint = @MovieIMDBPoint,
                            ModifyDate = @vToday
                        where
                            MovieID = @MovieID

                        select @vRecordID = @MovieID;
                end
        commit;
        select @vRecordID as "Result";
        IF @ConfirmTypeChange = 1 SELECT * FROM @Removed;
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
END

GO
CREATE OR ALTER PROCEDURE [dbo].[spMovieSELECT]
    @MovieID int

AS
BEGIN
    declare @vRowCount int = 0;
    select @vRowCount = COUNT(*) from dbo.Movies m where m.MovieID = @MovieID;

    if @vRowCount = 0 and @MovieID <> -1
    begin
        exec Log.sysErrorThrowException 60001, -1;
    end

    select
        m.MovieID as "MovieID",
        m.MovieName as "MovieName",
        m.IsSeries as "IsSeries",
        m.Description as "Description",
        m.MovieIMDBPoint as "MovieIMDBPoint",
        m.VideoPath as "VideoPath",
        m.PhotoPath as "PhotoPath",
        m.LikeCount as "LikeCount",
        m.DislikeCount as "DislikeCount",
        m.CreateDate as "CreateDate",
        m.ModifyDate as "ModifyDate"
    from
        Movies m
    where
        m.MovieID = @MovieID
END
GO

-- İki sonuç kümesi. Her sezon için ayrı bir sorgu çalıştırma.
CREATE OR ALTER PROCEDURE dbo.spSeriesLIST @MovieID int, @ActiveUserID int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Admin bit = 0;
    IF @ActiveUserID IS NOT NULL AND EXISTS (
        SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1)
        SET @Admin = 1;
    SELECT s.SeasonID, s.MovieID, s.SeasonNumber, s.SeasonName, s.Description, s.ReleaseDate, s.PhotoPath
    FROM dbo.Seasons s
    WHERE s.MovieID=@MovieID AND (@Admin=1 OR EXISTS
        (SELECT 1 FROM dbo.Episodes e WHERE e.SeasonID=s.SeasonID AND e.IsPublished=1))
    ORDER BY s.SeasonNumber;
    SELECT e.EpisodeID, e.SeasonID, e.EpisodeNumber, e.EpisodeName, e.Description, e.PhotoPath,
           e.VideoPath, e.IsPublished, e.DurationSeconds, e.ReleaseDate, e.EpisodeIMDBPoint
    FROM dbo.Episodes e JOIN dbo.Seasons s ON s.SeasonID=e.SeasonID
    WHERE s.MovieID=@MovieID AND (@Admin=1 OR e.IsPublished=1)
    ORDER BY s.SeasonNumber, e.EpisodeNumber;
END
GO
CREATE OR ALTER PROCEDURE dbo.spSeasonSAVE
    @ActiveUserID int, @MovieID int, @SeasonID int, @SeasonNumber int,
    @SeasonName nvarchar(255)=NULL, @Description nvarchar(max)=NULL,
    @ReleaseDate date=NULL, @PhotoPath nvarchar(1000)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1)
        THROW 60102, N'Yönetici yetkisi gerekli.',1;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.Movies WITH (UPDLOCK,HOLDLOCK) WHERE MovieID=@MovieID AND IsSeries=1)
        THROW 60103, N'Sezon eklemek için bir dizi seçin.',1;
    IF @SeasonID = -1
        INSERT dbo.Seasons(MovieID,SeasonNumber,SeasonName,Description,ReleaseDate,PhotoPath)
        OUTPUT inserted.SeasonID AS Result, CAST(NULL AS nvarchar(1000)) AS PreviousPhoto
        VALUES (@MovieID,@SeasonNumber,@SeasonName,@Description,@ReleaseDate,@PhotoPath);
    ELSE
        UPDATE dbo.Seasons SET SeasonNumber=@SeasonNumber, SeasonName=@SeasonName, Description=@Description,
            ReleaseDate=@ReleaseDate, PhotoPath=COALESCE(@PhotoPath,PhotoPath), ModifyDate=SYSDATETIME()
        OUTPUT inserted.SeasonID AS Result, deleted.PhotoPath AS PreviousPhoto
        WHERE MovieID=@MovieID AND SeasonID=@SeasonID;
    COMMIT;
END
GO
CREATE OR ALTER PROCEDURE dbo.spEpisodeSAVE
    @ActiveUserID int, @SeasonID int, @EpisodeID int, @EpisodeNumber int, @EpisodeName nvarchar(255),
    @Description nvarchar(max)=NULL, @ReleaseDate date=NULL, @PhotoPath nvarchar(1000)=NULL,
    @EpisodeIMDBPoint decimal(3,1)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1)
        THROW 60102, N'Yönetici yetkisi gerekli.',1;
    IF @EpisodeID = -1
        INSERT dbo.Episodes(SeasonID,EpisodeNumber,EpisodeName,Description,ReleaseDate,PhotoPath,EpisodeIMDBPoint)
        OUTPUT inserted.EpisodeID AS Result, CAST(NULL AS nvarchar(1000)) AS PreviousPhoto
        VALUES (@SeasonID,@EpisodeNumber,@EpisodeName,@Description,@ReleaseDate,@PhotoPath,@EpisodeIMDBPoint);
    ELSE
        UPDATE dbo.Episodes SET EpisodeNumber=@EpisodeNumber, EpisodeName=@EpisodeName, Description=@Description,
            ReleaseDate=@ReleaseDate, PhotoPath=COALESCE(@PhotoPath,PhotoPath), EpisodeIMDBPoint=@EpisodeIMDBPoint,
            ModifyDate=SYSDATETIME()
        OUTPUT inserted.EpisodeID AS Result, deleted.PhotoPath AS PreviousPhoto
        WHERE EpisodeID=@EpisodeID AND SeasonID=@SeasonID;
END
GO
CREATE OR ALTER PROCEDURE dbo.spEpisodeVideoUPDATE @ActiveUserID int, @EpisodeID int,
    @PreviousPath nvarchar(1000), @Path nvarchar(1000), @DurationSeconds int
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Episodes SET VideoPath=@Path, DurationSeconds=@DurationSeconds, ModifyDate=SYSDATETIME()
    WHERE EpisodeID=@EpisodeID AND ISNULL(VideoPath,N'')=@PreviousPath AND
        EXISTS (SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1);
    SELECT CASE WHEN EXISTS (SELECT 1 FROM dbo.Episodes WHERE EpisodeID=@EpisodeID AND VideoPath=@Path)
        THEN 1 ELSE 0 END;
END
GO
CREATE OR ALTER PROCEDURE dbo.spEpisodePublish @ActiveUserID int, @EpisodeID int, @IsPublished bit
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1)
        THROW 60102, N'Yönetici yetkisi gerekli.',1;
    UPDATE dbo.Episodes SET IsPublished=@IsPublished, ModifyDate=SYSDATETIME()
    WHERE EpisodeID=@EpisodeID AND (@IsPublished=0 OR NULLIF(VideoPath,'') IS NOT NULL);
    IF @@ROWCOUNT = 0 THROW 60104, N'Bölüm bulunamadı veya videosu henüz hazır değil.',1;
END
GO
CREATE OR ALTER PROCEDURE dbo.spEpisodeDELETE @ActiveUserID int, @EpisodeID int
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1)
        THROW 60102, N'Yönetici yetkisi gerekli.',1;
    DELETE FROM dbo.Episodes OUTPUT deleted.EpisodeID, deleted.PhotoPath, deleted.VideoPath
    WHERE EpisodeID=@EpisodeID;
END
GO
CREATE OR ALTER PROCEDURE dbo.spSeasonDELETE @ActiveUserID int, @SeasonID int
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1)
        THROW 60102, N'Yönetici yetkisi gerekli.',1;
    BEGIN TRANSACTION;
    DECLARE @Removed TABLE(EpisodeID int,PhotoPath nvarchar(1000),VideoPath nvarchar(1000));
    DELETE FROM dbo.Episodes WITH (HOLDLOCK) OUTPUT deleted.EpisodeID,deleted.PhotoPath,deleted.VideoPath INTO @Removed
        WHERE SeasonID=@SeasonID;
    DELETE FROM dbo.Seasons OUTPUT 0,deleted.PhotoPath,NULL INTO @Removed WHERE SeasonID=@SeasonID;
    COMMIT;
    SELECT * FROM @Removed;
END
GO
CREATE OR ALTER PROCEDURE dbo.spVideoDELETE
    @ActiveUserID int, @ExpectedPath nvarchar(1000), @MovieID int = NULL, @EpisodeID int = NULL,
    @Pending bit = 0
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserID=@ActiveUserID AND RoleID=1 AND Active=1)
        THROW 60102, N'Yönetici yetkisi gerekli.',1;
    IF NULLIF(LTRIM(RTRIM(@ExpectedPath)), N'') IS NULL
        THROW 60104, N'Silinecek video bulunamadı.',1;
    -- Onay penceresi açıkken başka bir yönetici videoyu değiştirmiş olabilir.
    IF @MovieID > 0 AND @EpisodeID IS NULL AND @Pending = 1
        UPDATE dbo.Movies SET PendingVideoPath=NULL
        OUTPUT deleted.PendingVideoPath
        WHERE MovieID=@MovieID AND IsSeries=0 AND PendingVideoPath=@ExpectedPath;
    ELSE IF @MovieID > 0 AND @EpisodeID IS NULL
        UPDATE dbo.Movies SET VideoPath=NULL, ModifyDate=GETDATE()
        OUTPUT deleted.VideoPath
        WHERE MovieID=@MovieID AND IsSeries=0 AND VideoPath=@ExpectedPath;
    ELSE IF @EpisodeID > 0 AND @MovieID IS NULL
        UPDATE dbo.Episodes SET VideoPath=NULL, DurationSeconds=NULL, IsPublished=0, ModifyDate=SYSDATETIME()
        OUTPUT deleted.VideoPath
        WHERE EpisodeID=@EpisodeID AND VideoPath=@ExpectedPath;
    ELSE THROW 60104, N'Tek bir film veya bölüm seçin.',1;
END
GO
COMMIT TRANSACTION;
GO
