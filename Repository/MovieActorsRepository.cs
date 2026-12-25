using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System.Data;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Repository
{
    public class MovieActorsRepository: IMovieActorsRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public MovieActorsRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: MOVIE ACTORS LIST :..
        public async Task<IEnumerable<MovieActorsListDTO>> MovieActorsLIST(int? movieID = null)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                if (movieID == null)
                    return await con.QueryAsync<MovieActorsListDTO>(SP_MOVIEACTORS_LIST, commandType: CommandType.StoredProcedure);

                return await con.QueryAsync<MovieActorsListDTO>("""
                    SELECT ma.MovieID, ma.ActorID, ma.CharacterName,
                           CONCAT(a.FirstName, ' ', a.LastName) AS FullName, a.PhotoPath
                    FROM dbo.MovieActors ma JOIN dbo.Actors a ON a.ActorID = ma.ActorID
                    WHERE ma.MovieID = @movieID
                    ORDER BY a.FirstName, a.LastName, a.ActorID
                    """, new { movieID });
            }
        }
        #endregion

        #region ..: MOVIE ACTORS SELECT :..
        public async Task<MovieActorsDTO> MovieActorsSELECT(int actorID, int movieID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActorID = actorID,
                    MovieID = movieID
                };
                return await con.QueryFirstAsync<MovieActorsDTO>(SP_MOVIEACTORS_SELECT, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE ACTORS SAVE :..
        public async Task<ResultDTO> MovieActorsSAVE(int activeUserID, int actorID, int movieID, string characterName,
                                                     bool isNew, int oldMovieID, int oldActorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    ActorID = actorID,
                    MovieID = movieID,
                    CharacterName = characterName,
                    IsNew = isNew,
                    OldMovieID = oldMovieID,
                    OldActorID = oldActorID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIEACTORS_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE ACTORS DELETE :..
        public async Task<ResultDTO> MovieActorsDELETE(int activeUserID, int movieID, int actorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    MovieID = movieID,
                    ActorID = actorID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIEACTORS_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_MOVIEACTORS_LIST = "dbo.spMovieActorsLIST";
        private readonly string SP_MOVIEACTORS_SELECT = "dbo.spMovieActorsSELECT";
        private readonly string SP_MOVIEACTORS_SAVE = "dbo.spMovieActorsSAVE";
        private readonly string SP_MOVIEACTORS_DELETE = "dbo.spMovieActorsDELETE";
    }
}
