using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System.Data;
using System.Runtime.InteropServices;

namespace Repository
{
    public class MovieReactionsRepository: IMovieReactionsRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public MovieReactionsRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: MOVIE REACTION SELECT :..
        public async Task<MovieReactionsDTO?> MovieReactionSELECT(int activeUserID, int movieID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    MovieID = movieID
                };
                return await con.QueryFirstOrDefaultAsync<MovieReactionsDTO>(SP_MOVIE_REACTION_SELECT, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE REACTION SAVE :..
        public async Task<ResultDTO> MovieReactionSAVE(int activeUserID, int movieID, bool isLike)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    MovieID = movieID,
                    IsLike = isLike
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIE_REACTION_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE REACTION DELETE :..
        public async Task<ResultDTO> MovieReactionDELETE(int activeUserID, int movieID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    MovieID = movieID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIE_REACTION_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_MOVIE_REACTION_SELECT = "dbo.spMovieReactionSELECT";
        private readonly string SP_MOVIE_REACTION_SAVE = "dbo.spMovieReactionSAVE";
        private readonly string SP_MOVIE_REACTION_DELETE = "dbo.spMovieReactionDELETE";
    }
}
