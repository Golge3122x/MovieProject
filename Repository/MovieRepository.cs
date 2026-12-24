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

        public async Task<ResultDTO> MovieSAVE(int movieID, string movieName, string description, string photoPath, decimal movieIMDBPoint, int activeUserID, int[]? categoryIDs = null)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    MovieID = movieID,
                    MovieName = movieName,
                    Description = description,
                    PhotoPath = photoPath,
                    MovieIMDBPoint = movieIMDBPoint,
                    ActiveUserID = activeUserID
                };
                // Kategori göndermeyen istemcilerin mevcut bağlantılarını koru.
                if (categoryIDs == null)
                    return await con.QueryFirstAsync<ResultDTO>(SP_MOVIE_SAVE, parameters, commandType: CommandType.StoredProcedure);

                await con.OpenAsync();
                // İç prosedürler hata durumunda bu isimle ROLLBACK yapıyor.
                using var transaction = con.BeginTransaction("Transaction1");
                var saved = await con.QuerySingleAsync<ResultDTO>(SP_MOVIE_SAVE, parameters, transaction,
                    commandType: CommandType.StoredProcedure);
                var current = await con.QueryAsync<int>(
                    "SELECT CategoryID FROM dbo.MovieCategories WITH (UPDLOCK, HOLDLOCK) WHERE MovieID = @MovieID",
                    new { MovieID = saved.Result }, transaction);

                foreach (var id in current.Except(categoryIDs))
                    await con.ExecuteAsync("dbo.spMovieCategoriesDELETE",
                        new { MovieID = saved.Result, CategoryID = id, ActiveUserID = activeUserID },
                        transaction, commandType: CommandType.StoredProcedure);

                foreach (var id in categoryIDs.Except(current))
                    await con.ExecuteAsync("dbo.spMovieCategoriesSAVE",
                        new { MovieID = saved.Result, CategoryID = id, ActiveUserID = activeUserID,
                            IsNew = true, OldMovieID = -1, OldCategoryID = -1 },
                        transaction, commandType: CommandType.StoredProcedure);

                await transaction.CommitAsync();
                return saved;
            }
        }

        public async Task<bool> IsPosterInUse(string photoPath)
        {
            using var con = new SqlConnection(_connectionString);
            return await con.ExecuteScalarAsync<bool>(
                "SELECT CASE WHEN EXISTS (SELECT 1 FROM dbo.Movies WHERE PhotoPath = @PhotoPath) THEN 1 ELSE 0 END",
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

        public async Task<ResultDTO> MovieDELETE(int movieID, int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    MovieID = movieID,
                    ActiveUserID = activeUserID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIE_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        private readonly string SP_MOVIE_LIST = "spMovieLIST";
        private readonly string SP_MOVIE_SELECT = "spMovieSELECT";
        private readonly string SP_MOVIE_SAVE = "spMovieSAVE";
        private readonly string SP_MOVIE_DELETE = "spMovieDELETE";

    }
}
