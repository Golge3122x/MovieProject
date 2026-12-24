-- Vitrin boşsa ana sayfa otomatik seçimi gösterir. Kurulum tekrar çalıştırılabilir.
IF OBJECT_ID(N'dbo.MovieShowcase', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.MovieShowcase (
        Position int NOT NULL CONSTRAINT PK_MovieShowcase PRIMARY KEY,
        MovieID int NOT NULL CONSTRAINT UQ_MovieShowcase_Movie UNIQUE,
        CONSTRAINT CK_MovieShowcase_Position CHECK (Position > 0),
        CONSTRAINT FK_MovieShowcase_Movies FOREIGN KEY (MovieID)
            REFERENCES dbo.Movies (MovieID) ON DELETE CASCADE
    );
END;
