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
    public class MovieDirectorRepository: IMovieDirectorRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public MovieDirectorRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: MOVIE DIRECTOR LIST :..
        public async Task<IEnumerable<MovieDirectorListDTO>> MovieDirectorLIST(int? movieID = null)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                if (!movieID.HasValue)
                    return await con.QueryAsync<MovieDirectorListDTO>(SP_MOVIE_DIRECTOR_LIST, commandType: CommandType.StoredProcedure);

                return await con.QueryAsync<MovieDirectorListDTO>("""
                    SELECT md.MovieID, d.DirectorID, CONCAT(d.FirstName, ' ', d.LastName) AS FullName, d.PhotoPath
                    FROM dbo.MovieDirectors md
                    JOIN dbo.Directors d ON d.DirectorID = md.DirectorID
                    WHERE md.MovieID = @movieID
                    ORDER BY FullName, d.DirectorID
                    """, new { movieID });
            }
        }
        #endregion

        #region ..: MOVIE DIRECTOR SELECT :..
        public async Task<MovieDirectorDTO> MovieDirectorSELECT(int directorID, int movieID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    DirectorID = directorID,
                    movieID = movieID
                };
                return await con.QueryFirstAsync<MovieDirectorDTO>(SP_MOVIE_DIRECTOR_SELECT, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE DIRECTOR SAVE :..
        public async Task<ResultDTO> MovieDirectorSAVE(int activeUserID, int directorID, int movieID, bool isNew, int oldMovieID, int oldDirectorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    DirectorID = directorID,
                    MovieID = movieID,
                    IsNew = isNew,
                    OldMovieID = oldMovieID,
                    OldDirectorID = oldDirectorID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIE_DIRECTOR_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE DIRECTOR DELETE :..
        public async Task<ResultDTO> MovieDirectorDELETE(int activeUserID, int movieID, int directorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    MovieID = movieID,
                    DirectorID = directorID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIE_DIRECTOR_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_MOVIE_DIRECTOR_LIST = "spMovieDirectorsLIST";
        private readonly string SP_MOVIE_DIRECTOR_SELECT = "spMovieDirectorsSELECT";
        private readonly string SP_MOVIE_DIRECTOR_SAVE = "spMovieDirectorsSAVE";
        private readonly string SP_MOVIE_DIRECTOR_DELETE = "spMovieDirectorsDELETE";
    }
}
