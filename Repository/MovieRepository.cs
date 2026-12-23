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

        public async Task<ResultDTO> MovieSAVE(int movieID, string movieName, string description, string photoPath, decimal movieIMDBPoint, int activeUserID)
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
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIE_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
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
