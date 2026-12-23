using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens.Experimental;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Repository
{
    public class MovieCategoryRepository : IMovieCategoryRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public MovieCategoryRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: MOVIE CATEGORY LIST :..
        public async Task<IEnumerable<MovieCategoryListDTO>> MovieCategoryLIST()
        {
            using (var con = new SqlConnection(_connectionString))
            {
                return await con.QueryAsync<MovieCategoryListDTO>(SP_MOVIECATEGORY_LIST, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE CATEGORY SAVE :..
        public async Task<ResultDTO> MovieCategorySAVE(int movieID, int categoryID, int activeUserID, bool isNew, int oldMovieID, int oldCategoryID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    MovieID = movieID,
                    CategoryID = categoryID,
                    ActiveUserID = activeUserID,
                    IsNew = isNew,
                    OldMovieID = oldMovieID,
                    OldCategoryID = oldCategoryID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIECATEGORY_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE CATEGORY DELETE :..
        public async Task<ResultDTO> MovieCategoryDELETE(int movieID, int categoryID, int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    MovieID = movieID,
                    CategoryID = categoryID,
                    ActiveUserID = activeUserID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_MOVIECATEGORY_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: MOVIE CATEGORY SELECT :..
        public async Task<MovieCategoryDTO> MovieCategorySELECT(int movieID, int categoryID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    MovieID = movieID,
                    CategoryID = categoryID
                };
                return await con.QueryFirstAsync<MovieCategoryDTO>(SP_MOVIECATEGORY_SELECT, parameters, commandType: CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_MOVIECATEGORY_LIST = "dbo.spMovieCategoriesLIST";
        private readonly string SP_MOVIECATEGORY_SAVE = "dbo.spMovieCategoriesSAVE";
        private readonly string SP_MOVIECATEGORY_DELETE = "dbo.spMovieCategoriesDELETE";
        private readonly string SP_MOVIECATEGORY_SELECT = "dbo.spMovieCategoriesSELECT";
    }
}
