using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace Repository
{
    public class MovieRepository : IMovieRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public MovieRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        public async Task<IEnumerable<MovieListDTO>> MovieLIST()
        {
            using (var con = new SqlConnection(_connectionString))
            {
                return await con.QueryAsync<MovieListDTO>(SP_MOVIE_LIST, commandType: CommandType.StoredProcedure);
            }
        }

        public async Task<IEnumerable<MovieActivityDTO>> ActivityList()
        {
            using var con = new SqlConnection(_connectionString);
            return await con.QueryAsync<MovieActivityDTO>("""
                SELECT m.MovieID, m.LikeCount, m.DislikeCount, COALESCE(c.CommentCount, 0) AS CommentCount
                FROM dbo.Movies m
                LEFT JOIN (
                    SELECT MovieID, COUNT(*) AS CommentCount
                    FROM dbo.Comments
                    GROUP BY MovieID
                ) c ON c.MovieID = m.MovieID
                """);
        }

        public async Task<MovieDTO> MovieSELECT(int movieID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    MovieID = movieID
                };
                return await con.QueryFirstAsync<MovieDTO>(SP_MOVIE_SELECT, parameters, commandType: CommandType.StoredProcedure);
            }
        }

        public async Task<MovieSaveResult> MovieSAVE(int movieID, string movieName, string description, string photoPath, string videoPath, decimal movieIMDBPoint, int activeUserID, int[]? categoryIDs = null, MovieRoleDTO[]? cast = null, bool? isSeries = null, MovieTypeChange? typeChange = null, int[]? directorIDs = null)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                await con.OpenAsync();
                // İç prosedürler hata durumunda bu isimle ROLLBACK yapıyor.
                using var transaction = con.BeginTransaction("Transaction1");
                var parameters = new
                {
                    MovieID = movieID,
                    MovieName = movieName,
                    Description = description,
                    PhotoPath = photoPath,
                    VideoPath = videoPath,
                    IsSeries = isSeries,
                    ConfirmTypeChange = typeChange != null,
                    MovieIMDBPoint = movieIMDBPoint,
                    ActiveUserID = activeUserID
                };
                // Gönderilmeyen alanlara dokunma. Boş dizi ilgili bağlantıları temizler.
                MovieSaveResult saved;
                using (var result = await con.QueryMultipleAsync(SP_MOVIE_SAVE, parameters, transaction,
                    commandType: CommandType.StoredProcedure))
                {
                    saved = await result.ReadSingleAsync<MovieSaveResult>();
                    if (typeChange != null)
                    {
                        saved.Removed = (await result.ReadAsync<RemovedMedia>()).ToArray();
                        // Onaydan sonra yeni bir video/bölüm eklendiyse tüm değişikliği geri al.
                        if (!typeChange.Matches(isSeries == true, saved.Removed))
                            throw new DBConcurrencyException("Videolar veya bölümler değişti. Kaydı yeniden açıp kontrol edin.");
                    }
                }
                if (cast != null)
                    await SaveCast(con, transaction, saved.Result, activeUserID, cast);
                if (directorIDs != null)
                    await SaveDirectors(con, transaction, saved.Result, activeUserID, directorIDs);
                if (categoryIDs != null)
                    await SaveCategories(con, transaction, saved.Result, activeUserID, categoryIDs);
                await transaction.CommitAsync();
                return saved;
            }
        }

        public async Task<string?> DeleteVideo(int? movieID, int? episodeID, string expectedPath, int activeUserID, bool pending)
        {
            using var con = new SqlConnection(_connectionString);
            return await con.QuerySingleOrDefaultAsync<string>("dbo.spVideoDELETE",
                new { MovieID = movieID, EpisodeID = episodeID, ExpectedPath = expectedPath, ActiveUserID = activeUserID,
                    Pending = pending }, commandType: CommandType.StoredProcedure);
        }

        public async Task<MovieVideoDTO?> MovieVideo(int movieID)
        {
            using var con = new SqlConnection(_connectionString);
            return await con.QuerySingleOrDefaultAsync<MovieVideoDTO>(
                "SELECT MovieID, VideoPath, PendingVideoPath FROM dbo.Movies WHERE MovieID = @movieID AND IsSeries = 0",
                new { movieID });
        }

        public async Task<IEnumerable<MovieVideoDTO>> PendingVideos(int activeUserID)
        {
            using var con = new SqlConnection(_connectionString);
            return await con.QueryAsync<MovieVideoDTO>("""
                SELECT MovieID, MovieName, VideoPath, PendingVideoPath FROM dbo.Movies
                WHERE IsSeries = 0 AND PendingVideoPath IS NOT NULL
                AND EXISTS (SELECT 1 FROM dbo.Users WHERE UserID = @activeUserID AND Active = 1 AND RoleID = 1);
                """, new { activeUserID });
        }

        public async Task<MovieVideoDTO?> PrepareVideo(int movieID, string previousPath, string path, int activeUserID)
        {
            using var con = new SqlConnection(_connectionString);
            // Yeniden başlatılan iş kendi dosyalarını silmesin. Sadece eski taslak kaldırılabilir.
            return await con.QuerySingleOrDefaultAsync<MovieVideoDTO>("""
                IF EXISTS (SELECT 1 FROM dbo.Movies WHERE MovieID = @movieID AND (VideoPath = @path OR PendingVideoPath = @path))
                    SELECT @movieID AS MovieID;
                ELSE
                    UPDATE dbo.Movies SET PendingVideoPath = @path
                    OUTPUT inserted.MovieID, deleted.PendingVideoPath
                    WHERE MovieID = @movieID AND IsSeries = 0 AND COALESCE(PendingVideoPath, VideoPath, N'') = @previousPath
                    AND EXISTS (SELECT 1 FROM dbo.Users WHERE UserID = @activeUserID AND Active = 1 AND RoleID = 1);
                """, new { movieID, previousPath, path, activeUserID });
        }

        public async Task<MovieVideoDTO?> PublishVideo(int movieID, string expectedPath, int activeUserID)
        {
            using var con = new SqlConnection(_connectionString);
            return await con.QuerySingleOrDefaultAsync<MovieVideoDTO>("""
                UPDATE dbo.Movies SET VideoPath = PendingVideoPath, PendingVideoPath = NULL, ModifyDate = GETDATE()
                OUTPUT inserted.MovieID, deleted.VideoPath
                WHERE MovieID = @movieID AND IsSeries = 0 AND PendingVideoPath = @expectedPath
                AND EXISTS (SELECT 1 FROM dbo.Users WHERE UserID = @activeUserID AND Active = 1 AND RoleID = 1);
                """, new { movieID, expectedPath, activeUserID });
        }

        private static async Task SaveCast(SqlConnection con, SqlTransaction transaction, int movieID, int activeUserID, MovieRoleDTO[] cast)
        {
            var current = (await con.QueryAsync<MovieRoleDTO>(
                "SELECT ActorID, CharacterName FROM dbo.MovieActors WITH (UPDLOCK, HOLDLOCK) WHERE MovieID = @movieID",
                new { movieID }, transaction)).ToDictionary(row => row.ActorID);

            foreach (var role in cast)
            {
                var character = role.CharacterName?.Trim() ?? "";
                var isNew = !current.Remove(role.ActorID, out var previous);
                if (!isNew && (previous?.CharacterName ?? "") == character) continue;
                await con.ExecuteAsync("dbo.spMovieActorsSAVE",
                    new { ActiveUserID = activeUserID, MovieID = movieID, role.ActorID, CharacterName = character,
                        IsNew = isNew, OldMovieID = movieID, OldActorID = role.ActorID },
                    transaction, commandType: CommandType.StoredProcedure);
            }
            foreach (var id in current.Keys)
                await con.ExecuteAsync("dbo.spMovieActorsDELETE",
                    new { ActiveUserID = activeUserID, MovieID = movieID, ActorID = id },
                    transaction, commandType: CommandType.StoredProcedure);
        }

        private static async Task SaveDirectors(SqlConnection con, SqlTransaction transaction, int movieID, int activeUserID, int[] directorIDs)
        {
            var current = await con.QueryAsync<int>(
                "SELECT DirectorID FROM dbo.MovieDirectors WITH (UPDLOCK, HOLDLOCK) WHERE MovieID = @movieID",
                new { movieID }, transaction);

            foreach (var id in current.Except(directorIDs))
                await con.ExecuteAsync("dbo.spMovieDirectorsDELETE",
                    new { ActiveUserID = activeUserID, MovieID = movieID, DirectorID = id },
                    transaction, commandType: CommandType.StoredProcedure);

            foreach (var id in directorIDs.Except(current))
                await con.ExecuteAsync("dbo.spMovieDirectorsSAVE",
                    new { ActiveUserID = activeUserID, MovieID = movieID, DirectorID = id, IsNew = true },
                    transaction, commandType: CommandType.StoredProcedure);
        }

        private static async Task SaveCategories(SqlConnection con, SqlTransaction transaction, int movieID, int activeUserID, int[] categoryIDs)
        {
            var current = await con.QueryAsync<int>(
                "SELECT CategoryID FROM dbo.MovieCategories WITH (UPDLOCK, HOLDLOCK) WHERE MovieID = @MovieID",
                new { MovieID = movieID }, transaction);

            foreach (var id in current.Except(categoryIDs))
                await con.ExecuteAsync("dbo.spMovieCategoriesDELETE",
                    new { MovieID = movieID, CategoryID = id, ActiveUserID = activeUserID },
                    transaction, commandType: CommandType.StoredProcedure);

            foreach (var id in categoryIDs.Except(current))
                await con.ExecuteAsync("dbo.spMovieCategoriesSAVE",
                    new { MovieID = movieID, CategoryID = id, ActiveUserID = activeUserID,
                        IsNew = true, OldMovieID = -1, OldCategoryID = -1 },
                    transaction, commandType: CommandType.StoredProcedure);
        }

        public async Task<bool> IsPosterInUse(string photoPath)
        {
            using var con = new SqlConnection(_connectionString);
            return await con.ExecuteScalarAsync<bool>(
                """
                SELECT CASE WHEN EXISTS (SELECT 1 FROM dbo.Movies WHERE PhotoPath = @PhotoPath)
                    OR EXISTS (SELECT 1 FROM dbo.Actors WHERE PhotoPath = @PhotoPath)
                    OR EXISTS (SELECT 1 FROM dbo.Directors WHERE PhotoPath = @PhotoPath)
                    OR EXISTS (SELECT 1 FROM dbo.Seasons WHERE PhotoPath = @PhotoPath)
                    OR EXISTS (SELECT 1 FROM dbo.Episodes WHERE PhotoPath = @PhotoPath)
                    THEN 1 ELSE 0 END
                """,
                new { PhotoPath = photoPath });
        }

        public async Task<int[]> ShowcaseList()
        {
            using var con = new SqlConnection(_connectionString);
            return (await con.QueryAsync<int>("SELECT MovieID FROM dbo.MovieShowcase ORDER BY Position")).ToArray();
        }

        public async Task<bool> SaveShowcase(int[] movieIds, int[] previousIds, int activeUserID)
        {
            using var con = new SqlConnection(_connectionString);
            await con.OpenAsync();
            using var transaction = con.BeginTransaction();
            var admin = await con.ExecuteScalarAsync<bool>(
                "SELECT RoleID FROM dbo.Users WITH (HOLDLOCK) WHERE UserID = @activeUserID",
                new { activeUserID }, transaction);
            if (!admin) throw new UnauthorizedAccessException();

            // İki yönetici aynı anda düzenlerse son kayıt diğerinin sırasını ezmesin.
            var current = await con.QueryAsync<int>(
                "SELECT MovieID FROM dbo.MovieShowcase WITH (UPDLOCK, HOLDLOCK) ORDER BY Position",
                transaction: transaction);
            if (!current.SequenceEqual(previousIds)) return false;

            await con.ExecuteAsync("""
                DELETE FROM dbo.MovieShowcase;
                INSERT INTO dbo.MovieShowcase (Position, MovieID)
                SELECT CAST([key] AS int) + 1, CAST([value] AS int)
                FROM OPENJSON(@ordered);
                """, new { ordered = JsonSerializer.Serialize(movieIds) }, transaction);
            await transaction.CommitAsync();
            return true;
        }

        public async Task<MovieSaveResult> MovieDELETE(int movieID, int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    MovieID = movieID,
                    ActiveUserID = activeUserID
                };
                await con.OpenAsync();
                using var transaction = con.BeginTransaction("Transaction1");
                var media = await con.QuerySingleAsync<RemovedMedia>(
                    "SELECT VideoPath, PendingVideoPath FROM dbo.Movies WITH (UPDLOCK) WHERE MovieID = @MovieID", parameters, transaction);
                await con.ExecuteAsync("DELETE FROM dbo.MovieDirectors WHERE MovieID = @MovieID", parameters, transaction);
                await con.ExecuteAsync("DELETE FROM dbo.MovieActors WHERE MovieID = @MovieID", parameters, transaction);
                var result = await con.QuerySingleAsync<MovieSaveResult>(SP_MOVIE_DELETE, parameters, transaction,
                    commandType: CommandType.StoredProcedure);
                result.Removed = [media];
                await transaction.CommitAsync();
                return result;
            }
        }
        private readonly string SP_MOVIE_LIST = "spMovieLIST";
        private readonly string SP_MOVIE_SELECT = "spMovieSELECT";
        private readonly string SP_MOVIE_SAVE = "spMovieSAVE";
        private readonly string SP_MOVIE_DELETE = "spMovieDELETE";

    }
}
