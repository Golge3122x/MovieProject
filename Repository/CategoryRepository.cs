using Core.DTOs;
using Core.IRepository;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System.Data;

namespace Repository
{
    public class CategoryRepository: ICategoryRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public CategoryRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: CATEGORY LIST :..
        public async Task<IEnumerable<CategoryListDTO>> CategoryLIST()
        {
            using (var con = new SqlConnection(_connectionString))
            {
                return await con.QueryAsync<CategoryListDTO>(SP_CATEGORY_LIST, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: CATEGORY SELECT :..
        public async Task<CategoryDTO> CategorySELECT(int categoryID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    CategoryID = categoryID
                };
                return await con.QueryFirstAsync<CategoryDTO>(SP_CATEGORY_SELECT, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion
        
        #region ..: CATEGORY SAVE :..
        public async Task<ResultDTO> CategorySAVE(int activeUserID, int categoryID, string categoryName)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    CategoryID = categoryID,
                    CategoryName = categoryName
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_CATEGORY_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: CATEGORY DELETE :..
        public async Task<ResultDTO> CategoryDELETE(int categoryID, int activeUserID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    CategoryID = categoryID,
                    ActiveUserID = activeUserID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_CATEGORY_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        } 
        #endregion


        private readonly string SP_CATEGORY_LIST = "spCategoryLIST";
        private readonly string SP_CATEGORY_SELECT = "spCategorySELECT";
        private readonly string SP_CATEGORY_SAVE = "spCategorySAVE";
        private readonly string SP_CATEGORY_DELETE = "spCategoryDELETE";

    }
}
