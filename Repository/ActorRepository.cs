using Core.DTOs;
using Core.IRepository;
using Core.IService;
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
    public class ActorRepository: IActorRepository
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;

        public ActorRepository(IConfiguration configuration)
        {
            _configuration = configuration;
            _connectionString = _configuration.GetConnectionString("DBConnection") ?? "";
        }

        #region ..: ACTOR LIST :..
        public async Task<IEnumerable<ActorListDTO>> ActorLIST()
        {
            using (var con = new SqlConnection(_connectionString))
            {
                return await con.QueryAsync<ActorListDTO>(SP_ACTOR_LIST, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: ACTOR SELECT :..
        public async Task<ActorDTO> ActorSELECT(int actorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActorID = actorID
                };
                return await con.QueryFirstAsync<ActorDTO>(SP_ACTOR_SELECT, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        #region ..: ACTOR SAVE :..
        public async Task<ResultDTO> ActorSAVE(int activeUserID, int actorID, string firstName, string lastName, string biography,
                                               DateOnly birthDay, string photoPath)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    ActorID = actorID,
                    FirstName = firstName,
                    LastName = lastName,
                    Biography = biography,
                    BirthDay = birthDay,
                    PhotoPath = photoPath
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_ACTOR_SAVE, parameters, commandType: CommandType.StoredProcedure);
            }
        }
        #endregion

        public async Task<ResultDTO> ActorDELETE(int activeUserID, int actorID)
        {
            using (var con = new SqlConnection(_connectionString))
            {
                var parameters = new
                {
                    ActiveUserID = activeUserID,
                    ActorID = actorID
                };
                return await con.QueryFirstAsync<ResultDTO>(SP_ACTOR_DELETE, parameters, commandType: CommandType.StoredProcedure);
            }
        }


        private readonly string SP_ACTOR_LIST = "dbo.spActorLIST";
        private readonly string SP_ACTOR_SELECT = "dbo.spActorSELECT";
        private readonly string SP_ACTOR_SAVE = "dbo.spActorSAVE";
        private readonly string SP_ACTOR_DELETE = "dbo.spActorDELETE";
    }
}
